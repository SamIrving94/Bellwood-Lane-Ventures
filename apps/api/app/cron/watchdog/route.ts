import { env } from '@/env';
import { database } from '@repo/database';
import { NextResponse } from 'next/server';
import { findDatabaseFault, sendDatabaseDown } from '../_lib/database-down';
import {
  CRON_MAX_STALENESS_HOURS,
  type CronName,
  neverRunIsStale,
  readCronHeartbeat,
  watchStartKey,
} from '../_lib/heartbeat';

// Cron watchdog — checks every registered cron's heartbeat.
//
// Noise contract (the founder reviews these cards by hand):
//   - ONE open card per silent cron, ever — keyed `cron-watchdog:<name>`.
//     Repeat watchdog runs UPDATE that card (fresher hours-since) instead of
//     stacking a new card per day.
//   - When the cron recovers, its card is auto-completed. Founders should
//     only ever see alerts that are CURRENTLY true.
//   - Legacy day-bucketed cards (`cron-watchdog:<name>:<date>`) are swept by
//     the same recovery pass, clearing the historical pile-up.
//
// The database itself is checked first. Without it there are no heartbeats to
// read and no card to raise, so that fault is emailed (_lib/database-down.ts).
export const POST = async (request: Request) => {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const fault = await findDatabaseFault();
  if (fault) {
    const emailed = await sendDatabaseDown(fault);
    return NextResponse.json(
      { error: 'The database does not answer', fault, emailed },
      { status: 503 }
    );
  }

  const now = Date.now();
  const stale: Array<{
    name: CronName;
    hoursSince: number | null;
    maxHours: number;
  }> = [];
  const healthy: CronName[] = [];

  for (const name of Object.keys(CRON_MAX_STALENESS_HOURS) as CronName[]) {
    const maxHours = CRON_MAX_STALENESS_HOURS[name];
    // Not in the map = not watchdogged (founder-triggered crons like
    // scouting). Object.keys never yields these, but the map is Partial so
    // the type demands the guard.
    if (maxHours === undefined) continue;
    const hb = await readCronHeartbeat(name);
    const maxAgeMs = maxHours * 3_600_000;

    if (!hb) {
      // No recorded success yet — either it has never run or it fails before
      // it can report. Surface it so a never-running cron doesn't stay
      // invisible, but only once we have been looking for a full window: a
      // newly watched cron has no heartbeat until its first run, and that
      // gap is not a fault (see neverRunIsStale).
      let watchStartedAt: string | null = null;
      try {
        const row = await database.setting.findUnique({
          where: { key: watchStartKey(name) },
        });
        watchStartedAt = typeof row?.value === 'string' ? row.value : null;
        if (!watchStartedAt) {
          await database.setting.upsert({
            where: { key: watchStartKey(name) },
            create: {
              key: watchStartKey(name),
              value: new Date(now).toISOString(),
            },
            update: { value: new Date(now).toISOString() },
          });
        }
      } catch {
        // Cannot read or write the marker: fall through as a first look.
      }
      if (neverRunIsStale(watchStartedAt, maxHours, now)) {
        stale.push({ name, hoursSince: null, maxHours });
      }
      continue;
    }

    const ageMs = now - new Date(hb.lastSuccessAt).getTime();
    if (ageMs > maxAgeMs) {
      stale.push({ name, hoursSince: Math.round(ageMs / 3_600_000), maxHours });
    } else {
      healthy.push(name);
    }
  }

  let raised = 0;
  for (const s of stale) {
    const dedupKey = `cron-watchdog:${s.name}`;
    const title = `Cron "${s.name}" has gone silent`;
    const description =
      s.hoursSince === null
        ? `The "${s.name}" cron has no recorded successful run. It may never have run, or is failing before it can report success. Check the Vercel cron logs for this function.`
        : `The "${s.name}" cron last succeeded ~${s.hoursSince}h ago, past its ${s.maxHours}h window. It is likely failing or timing out. Check the Vercel cron logs for this function.`;

    try {
      // Upsert: first detection creates the card; while the cron stays dead,
      // subsequent runs refresh the same card (and reopen it if it was
      // completed and the cron died again).
      await database.founderAction.upsert({
        where: { dedupKey },
        create: {
          type: 'general',
          priority: 'high',
          title,
          description,
          agent: 'system',
          dedupKey,
          metadata: { cron: s.name, hoursSince: s.hoursSince },
        },
        update: {
          status: 'pending',
          priority: 'high',
          title,
          description,
          resolvedAt: null,
          resolvedBy: null,
          metadata: { cron: s.name, hoursSince: s.hoursSince },
        },
      });
      raised++;
    } catch {
      // Non-fatal for a monitoring route.
    }
  }

  // Retired-watchdog sweep: crons removed from CRON_MAX_STALENESS_HOURS
  // (scouting became founder-triggered on 27 Aug 2026) can leave an open
  // "gone silent" card behind that no healthy-recovery pass will ever touch,
  // because the cron is no longer checked at all. Close those cards — silence
  // is now a founder choice, not a fault.
  const RETIRED_WATCHDOG_CRONS = ['scouting'] as const;
  let retiredClosed = 0;
  for (const name of RETIRED_WATCHDOG_CRONS) {
    try {
      const res = await database.founderAction.updateMany({
        where: {
          dedupKey: { startsWith: `cron-watchdog:${name}` },
          status: { in: ['pending', 'in_progress'] },
        },
        data: { status: 'completed', resolvedAt: new Date() },
      });
      retiredClosed += res.count;
    } catch {
      // Non-fatal.
    }
  }

  // Recovery sweep: complete every open watchdog card (current stable key OR
  // legacy day-bucketed keys) for crons that are healthy again.
  let autoResolved = 0;
  for (const name of healthy) {
    try {
      const res = await database.founderAction.updateMany({
        where: {
          dedupKey: { startsWith: `cron-watchdog:${name}` },
          status: { in: ['pending', 'in_progress'] },
        },
        data: { status: 'completed', resolvedAt: new Date() },
      });
      autoResolved += res.count;
    } catch {
      // Non-fatal.
    }
  }

  // Expiry sweep: informational cards (briefings, market briefs, daily
  // review prompts) set expiresAt — once past it they're dead news, not
  // pending work. type is restricted so quote-ops' approve_offer SLA flow
  // (which reads expiresAt itself to raise breach alerts) is untouched.
  let expired = 0;
  try {
    const res = await database.founderAction.updateMany({
      where: {
        expiresAt: { lt: new Date() },
        status: { in: ['pending', 'in_progress'] },
        type: { in: ['general', 'review_leads'] },
      },
      data: { status: 'expired' },
    });
    expired = res.count;
  } catch {
    // Non-fatal.
  }

  return NextResponse.json({
    success: true,
    checked: Object.keys(CRON_MAX_STALENESS_HOURS).length,
    stale: stale.map((s) => s.name),
    raised,
    autoResolved,
    retiredClosed,
    expired,
  });
};

// Vercel cron sends GET by default.
export const GET = POST;
