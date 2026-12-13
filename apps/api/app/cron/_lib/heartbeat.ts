import { database } from '@repo/database';
import { log } from '@repo/observability/log';

/**
 * Cron heartbeat + watchdog support.
 *
 * Each cron records a successful run via `recordCronHeartbeat(name)`, which
 * upserts a `Setting` row keyed `cron:heartbeat:<name>`. The `/cron/watchdog`
 * route reads these back and raises a FounderAction when a cron has gone silent
 * past its expected window — so a failing or timing-out cron is no longer
 * invisible. (A scouting timeout once produced "zero leads for weeks" before
 * anyone noticed, precisely because nothing surfaced the silence.)
 */

export type CronName =
  | 'scouting'
  | 'lead-appraise'
  | 'pipeline-appraise'
  | 'pipeline-outreach'
  | 'pipeline-summary'
  | 'sla-alerts'
  | 'legal-chaser'
  | 'deep-appraisal'
  | 'ch-stream'
  | 'avm-backtest'
  | 'guide-research'
  | 'provider-health'
  | 'google-sync'
  | 'google-daily'
  | 'meta-leads-sync'
  | 'pipeline-sync'
  | 'auction-unsold'
  | 'auction-unsold-enrich'
  | 'auction-unsold-photos';

// Max age (hours) between successful runs before the watchdog alerts. Tuned to
// the documented daily schedules with head-room for timezone/retry jitter.
//
// Partial on purpose: a cron with NO entry here still records heartbeats but
// is never watchdogged. `scouting` moved to that category on 27 Aug 2026 —
// it is founder-triggered now (Settings → Scouting → "Run scout now"), so
// days of silence is a spend decision, not a failure.
export const CRON_MAX_STALENESS_HOURS: Partial<Record<CronName, number>> = {
  'lead-appraise': 28,
  'pipeline-appraise': 28,
  'pipeline-outreach': 28,
  'pipeline-summary': 28,
  'sla-alerts': 28,
  // Weekday-only schedule: Friday 09:30 → Monday 09:30 is a legitimate 72h
  // gap, so the alert window must clear a full weekend.
  'legal-chaser': 80,
  'deep-appraisal': 28,
  // Every-30-min schedule; heartbeats fire even on not-configured skips, so
  // a few hours of silence really does mean the drain has stopped running.
  'ch-stream': 3,
  // Monthly (28th). 35 days clears one skipped run before the watchdog
  // shouts; two silent months is a real failure.
  'avm-backtest': 35 * 24,
  // Weekly (Saturday 06:00). Nine days clears one late run; two silent
  // Saturdays means no guide drafted for a fortnight, which is a failure.
  'guide-research': 9 * 24,
  // Daily. If the key check itself goes silent, a dead key goes unseen again.
  'provider-health': 28,
  // The two safety nets behind paid leads (added 13 Dec 2026: neither was
  // watched, so either could have stopped unseen). Both run every 30
  // minutes and record a heartbeat only after they really read their
  // source: Meta's lead forms, and the enquiries table.
  'meta-leads-sync': 3,
  'pipeline-sync': 3,
  // Daily (06:20). Records a heartbeat only when at least one auction
  // house's unsold list was read, so "ran but read nothing" goes stale.
  'auction-unsold': 28,
  // Daily (06:45), after the list is stored. No heartbeat when every lot
  // page failed or the Land Registry files could not be read.
  'auction-unsold-enrich': 28,
  // Daily (07:10), after the lot details. A heartbeat when nothing was due
  // or at least one lot page answered; every read failing leaves none.
  'auction-unsold-photos': 28,
  // google-sync and google-daily are deliberately absent: they record
  // heartbeats but are not watchdogged. A cron with no heartbeat yet reads
  // as stale, so listing them would put a false alarm on the founder desk
  // between deploy and first run. A dead Google connection surfaces on
  // Settings → Google instead.
};

/**
 * When a watched cron has NO heartbeat at all, is that an alarm yet?
 *
 * Not until the watchdog has been looking for a full window. A cron added
 * to the list has no heartbeat between the deploy and its first run (up to
 * a day for a daily job), and alarming in that gap puts a false "gone
 * silent" card on the founder's desk: the reason google-sync was left off
 * the list. `watchStartedAt` is when the watchdog first looked for this
 * cron and found nothing (null = this is the first look).
 */
export function neverRunIsStale(
  watchStartedAt: string | null,
  maxHours: number,
  now: number
): boolean {
  if (!watchStartedAt) return false;
  const started = Date.parse(watchStartedAt);
  if (!Number.isFinite(started)) return false;
  return now - started > maxHours * 3_600_000;
}

export const watchStartKey = (name: string) => `cron:watch-start:${name}`;

export type CronHeartbeat = {
  lastSuccessAt: string; // ISO timestamp
  lastRunId?: string;
  note?: string;
};

const settingKey = (name: string) => `cron:heartbeat:${name}`;

/**
 * Record a successful cron run. A heartbeat failure must NEVER break the cron
 * it reports on, so all errors are swallowed (logged at warn).
 */
export async function recordCronHeartbeat(
  name: CronName,
  meta?: { runId?: string; note?: string }
): Promise<void> {
  const value: CronHeartbeat = {
    lastSuccessAt: new Date().toISOString(),
    lastRunId: meta?.runId,
    note: meta?.note,
  };
  try {
    await database.setting.upsert({
      where: { key: settingKey(name) },
      create: { key: settingKey(name), value },
      update: { value },
    });
  } catch (err) {
    log.warn('recordCronHeartbeat failed', {
      name,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function readCronHeartbeat(
  name: CronName
): Promise<CronHeartbeat | null> {
  const row = await database.setting.findUnique({
    where: { key: settingKey(name) },
  });
  return (row?.value as CronHeartbeat | undefined) ?? null;
}
