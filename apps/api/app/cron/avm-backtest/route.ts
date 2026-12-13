import { env } from '@/env';
import { type Prisma, database } from '@repo/database';
import { fetchPricePaidWithAddresses } from '@repo/property-data/src/hmlr';
import { normaliseUkAddress } from '@repo/scouting/src/address-normalise';
import { NextResponse } from 'next/server';
import {
  HMLR_CALL_SPACING_MS,
  MAX_POSTCODES_PER_RUN,
  RECHECK_AFTER_DAYS,
  buildBacktestActionCopy,
  floorAreaSourceOf,
  pickOutcomeSale,
  summariseMatched,
} from '../_lib/avm-backtest';
import {
  type MissRow,
  computeWorstMisses,
  worstMissesCardLine,
} from '../_lib/avm-worst-misses';
import {
  type WorstMissesRead,
  readWorstMisses,
} from '../_lib/avm-worst-misses-read';
import { recordCronHeartbeat } from '../_lib/heartbeat';

/**
 * /cron/avm-backtest — monthly: judge frozen appraisals against reality.
 *
 * Every runAVM call site freezes an AvmSnapshot at decision time. This cron
 * (monthly, after HM Land Registry publishes the previous month's Price Paid
 * Data) does three things, in order:
 *
 *   1. EXCLUDE snapshots for properties we bought. Our purchase price is a
 *      discounted deal, not market value, so it cannot judge the AVM. (The
 *      resale-based test for deals we DID buy is scripts/avm-backtest.mts.)
 *   2. MATCH every pending snapshot to the property's first HMLR sale AFTER
 *      the appraisal, one free HMLR call per postcode, confident address
 *      matches only. Rows past the 18-month window are written off.
 *   3. REPORT: roll the whole matched cohort up (overall + by confidence,
 *      source, type, comps path, price band, engine version, floor-area
 *      source), store it as an AgentEvent, and refresh one deduped founder
 *      card for the month.
 *   4. WORST MISSES: code picks the worst tenth of the matched sales and
 *      counts what they share; then, last of all and only if there is time,
 *      one model call points at combinations worth counting. Code counts
 *      those too and drops any that do not hold up. Display-only. It runs
 *      AFTER the reading, the card and the heartbeat are stored, so a slow
 *      or failed model call can never cost the month its reading.
 *
 * Nothing here edits a snapshot's frozen appraisal fields — only the outcome
 * columns are appended. The AVM itself is NOT changed by this cron: the
 * decision (Sep 2026) is that the engine stays put until this has run.
 *
 * Auth: Bearer CRON_SECRET. Manual trigger: POST the same URL.
 */
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/** A little under maxDuration, for working out how much time is left. */
const RUN_BUDGET_MS = 290_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const propertyKey = (address: string, postcode: string): string => {
  const n = normaliseUkAddress(`${address}, ${postcode}`);
  return `${n.houseNumber ?? ''}|${n.street ?? ''}|${n.postcode ?? postcode.toUpperCase().trim()}`;
};

async function handle(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const runId = `avm-backtest_${Date.now()}`;
  const now = new Date();
  const monthLabel = now.toISOString().slice(0, 7);

  // ── 1. Exclude properties we bought ──────────────────────────────────
  // A deal that exchanged or completed is ours; its price is not an outcome.
  const bought = await database.deal.findMany({
    where: { status: { in: ['exchanged', 'completed'] } },
    select: { id: true, address: true, postcode: true },
  });
  const boughtKeys = new Set(
    bought.map((d) => propertyKey(d.address, d.postcode))
  );
  const boughtDealIds = new Set(bought.map((d) => d.id));

  const pendingAll = await database.avmSnapshot.findMany({
    where: { matchStatus: 'pending' },
    orderBy: { appraisedAt: 'asc' },
    select: {
      id: true,
      source: true,
      sourceId: true,
      address: true,
      postcode: true,
      appraisedAt: true,
      lastCheckedAt: true,
    },
  });

  let excluded = 0;
  const stillPending: typeof pendingAll = [];
  for (const s of pendingAll) {
    const ours =
      (s.source === 'deal' && s.sourceId && boughtDealIds.has(s.sourceId)) ||
      boughtKeys.has(propertyKey(s.address, s.postcode));
    if (ours) {
      await database.avmSnapshot.update({
        where: { id: s.id },
        data: {
          matchStatus: 'excluded',
          exclusionReason: 'bought',
          lastCheckedAt: now,
        },
      });
      excluded++;
    } else {
      stillPending.push(s);
    }
  }

  // ── 2. Match against HMLR, one call per postcode ─────────────────────
  const recheckBefore = new Date(
    now.getTime() - RECHECK_AFTER_DAYS * 24 * 60 * 60 * 1000
  );
  const due = stillPending.filter(
    (s) => !s.lastCheckedAt || s.lastCheckedAt < recheckBefore
  );
  const byPostcode = new Map<string, typeof due>();
  for (const s of due) {
    const key = s.postcode.toUpperCase().trim();
    const list = byPostcode.get(key) ?? [];
    list.push(s);
    byPostcode.set(key, list);
  }
  // Oldest appraisal first: those are the rows most likely to have sold.
  const postcodes = [...byPostcode.keys()].slice(0, MAX_POSTCODES_PER_RUN);

  let matched = 0;
  let expired = 0;
  let checked = 0;
  let hmlrErrors = 0;
  for (const postcode of postcodes) {
    const rows = byPostcode.get(postcode) ?? [];
    let sales: Awaited<ReturnType<typeof fetchPricePaidWithAddresses>> = [];
    // The reader THROWS when the Land Registry cannot be read. It used to
    // return [] on failure, so this catch never ran: on 28 Nov 2026 all 75
    // calls were refused and every row was stamped as checked with no sales.
    // A postcode we could not ask about is left untouched and retried.
    let unreadable = false;
    try {
      sales = await fetchPricePaidWithAddresses(postcode, 100);
    } catch (err) {
      hmlrErrors++;
      unreadable = true;
      console.warn(
        `[avm-backtest] Land Registry unreadable for ${postcode} (${err instanceof Error ? err.message : String(err)}): rows left for the next run`
      );
    }
    for (const s of rows) {
      if (unreadable) continue;
      checked++;
      const outcome = pickOutcomeSale(s, sales, now);
      if (outcome.status === 'matched') {
        await database.avmSnapshot.update({
          where: { id: s.id },
          data: {
            matchStatus: 'matched',
            matchedAt: now,
            lastCheckedAt: now,
            soldPricePence: Math.round(outcome.sale.price * 100),
            soldDate: new Date(outcome.sale.date),
            soldAddress: outcome.sale.address,
            matchScore: outcome.score,
            matchConfidence: outcome.confidence,
          },
        });
        matched++;
      } else if (outcome.status === 'expired') {
        await database.avmSnapshot.update({
          where: { id: s.id },
          data: {
            matchStatus: 'expired',
            lastCheckedAt: now,
            matchScore: outcome.bestScore,
          },
        });
        expired++;
      } else {
        await database.avmSnapshot.update({
          where: { id: s.id },
          data: { lastCheckedAt: now, matchScore: outcome.bestScore },
        });
      }
    }
    await sleep(HMLR_CALL_SPACING_MS);
  }

  // ── 3. Report over the WHOLE matched cohort ──────────────────────────
  const matchedRows = await database.avmSnapshot.findMany({
    where: { matchStatus: 'matched' },
    select: {
      id: true,
      // Only for the postcode-area label in the worst-misses read; the
      // postcode itself is never stored in the report or sent to a model.
      postcode: true,
      appraisedAt: true,
      soldDate: true,
      comparableCount: true,
      pointEstimatePence: true,
      lowPence: true,
      highPence: true,
      soldPricePence: true,
      confidenceLevel: true,
      source: true,
      propertyType: true,
      csaSource: true,
      engineVersion: true,
      // Only for floorAreaSource; reduced to a label below, never stored.
      resultJson: true,
    },
  });
  const cohort: MissRow[] = matchedRows
    .filter((r) => r.soldPricePence != null)
    .map(({ resultJson, id, ...r }) => ({
      ...r,
      snapshotId: id,
      soldPricePence: r.soldPricePence as number,
      floorAreaSource: floorAreaSourceOf(resultJson),
    }));
  const summary = summariseMatched(cohort);
  const worst = computeWorstMisses(cohort);

  const counts = await database.avmSnapshot.groupBy({
    by: ['matchStatus'],
    _count: { _all: true },
  });
  const countOf = (status: string) =>
    counts.find((c) => c.matchStatus === status)?._count._all ?? 0;
  const cohortCounts = {
    pending: countOf('pending'),
    matched: countOf('matched'),
    excluded: countOf('excluded'),
    expired: countOf('expired'),
  };

  const copy = buildBacktestActionCopy({
    summary,
    pending: cohortCounts.pending,
    excluded: cohortCounts.excluded,
    expired: cohortCounts.expired,
    monthLabel,
    unreadable: { failed: hmlrErrors, asked: postcodes.length },
    worstMissesLine: worstMissesCardLine(worst.facts),
  });

  // Stored with the facts now and the model's read later, so the page can
  // tell "not read yet" from "read, and nothing held up".
  const readNotRun: WorstMissesRead = {
    status: worst.facts.enough ? 'not_run' : 'too_few',
  };
  const eventPayload = (read: WorstMissesRead) =>
    ({
      runId,
      monthLabel,
      thisRun: {
        checked,
        matched,
        expired,
        excluded,
        postcodesQueried: postcodes.length,
        postcodesDeferred: Math.max(0, byPostcode.size - postcodes.length),
        hmlrErrors,
      },
      cohort: cohortCounts,
      summary,
      worstMisses: { facts: worst.facts, read },
    }) as unknown as Prisma.InputJsonObject;

  const event = await database.agentEvent.create({
    data: {
      agent: 'appraiser',
      eventType: 'avm_backtest',
      summary: copy.title,
      pipelineRunId: runId,
      payload: eventPayload(readNotRun),
    },
  });

  const dedupKey = `avm-backtest:${monthLabel}`;
  const actionData = {
    priority: copy.priority,
    title: copy.title,
    description: copy.description,
    metadata: {
      cohort: cohortCounts,
      overall: summary.overall,
    } as unknown as Prisma.InputJsonObject,
    expiresAt: new Date(now.getTime() + 35 * 24 * 60 * 60 * 1000),
  };
  await database.founderAction.upsert({
    where: { dedupKey },
    create: {
      type: 'general',
      agent: 'appraiser',
      status: 'pending',
      dedupKey,
      agentEventId: event.id,
      ...actionData,
    },
    update: { agentEventId: event.id, ...actionData },
  });

  // A run that could not read the Land Registry for ANY postcode did no
  // work, so it records no heartbeat: the watchdog then says the backtest
  // has gone quiet, instead of a green tick over a run that read nothing.
  const readNothing = postcodes.length > 0 && hmlrErrors === postcodes.length;
  if (!readNothing) {
    await recordCronHeartbeat('avm-backtest', {
      runId,
      note: `${matched} matched this run, ${summary.n} in cohort${hmlrErrors > 0 ? `, ${hmlrErrors} of ${postcodes.length} postcodes unreadable` : ''}`,
    });
  }

  // Last, and only now that the reading is safely stored: the model's read
  // of the worst misses. It never throws, and a failure to store it is
  // logged and left: the facts are already on the event.
  const read = await readWorstMisses({
    facts: worst.facts,
    allFeatures: worst.allFeatures,
    msLeft: RUN_BUDGET_MS - (Date.now() - now.getTime()),
  });
  if (read.status !== readNotRun.status) {
    await database.agentEvent
      .update({
        where: { id: event.id },
        data: { payload: eventPayload(read) },
      })
      .catch((err) =>
        console.warn(
          '[avm-backtest] could not store the worst-misses read',
          err
        )
      );
  }

  return NextResponse.json({
    ok: !readNothing,
    runId,
    worstMissesRead: read.status,
    thisRun: {
      checked,
      matched,
      expired,
      excluded,
      postcodesQueried: postcodes.length,
      hmlrErrors,
    },
    cohort: cohortCounts,
    overall: summary.overall,
  });
}

export const GET = handle;
export const POST = handle;
