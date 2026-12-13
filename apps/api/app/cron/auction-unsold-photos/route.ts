import { env } from '@/env';
import { hasLlmProvider } from '@repo/ai/claude';
import {
  type PhotoReadOutcome,
  fetchUnsoldHtml,
  parseAuctionHouseLotPage,
  photoReadFields,
  planUnsoldPhotoReads,
  rankStoredUnsoldHomes,
  readLotPagePhotoUrls,
  screenPropertyCondition,
} from '@repo/auctions';
import { database } from '@repo/database';
import { NextResponse } from 'next/server';
import { recordCronHeartbeat } from '../_lib/heartbeat';

/**
 * /cron/auction-unsold-photos — every morning, after the lot details.
 *
 * Reads the condition of each "Worth a call" unsold home from its own
 * photos: up to ten of them, spread across the lot page's gallery, not
 * just the front of the house (founder, 13 Dec 2026: "read all the
 * photos"). The answer goes in PhotoConditionRead and is shown on the
 * row at /auctions: Tired · no kitchen, damp · 10 of 16 photos read.
 *
 * A second opinion, never a number. It changes no rank, valuation or
 * offer, and contacts nobody.
 *
 * Cost: one model call per home (feature `property_vision`, logged in
 * LlmCallLog), at most PHOTO_READS_PER_RUN a morning, each home ONCE.
 * Same ranking as the page (`rankStoredUnsoldHomes`), so it reads the
 * homes the founder sees under "Worth a call".
 */

export const maxDuration = 300;

/** Lots loaded for ranking: the page's own window, so the two agree. */
const HISTORY_DAYS = 180;
/** Stop starting new reads after this long. A read can take a minute. */
const BUDGET_MS = 200_000;
const PAUSE_MS = 700;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Open one lot's page, take its photos and ask the reader. The page is
 * fetched again here (the detail job does not keep photos): one request
 * per Worth-a-call home, once.
 */
async function readOneLot(lot: {
  id: string;
  lotUrl: string;
  address: string;
}): Promise<ReturnType<typeof photoReadFields>> {
  const html = await fetchUnsoldHtml(lot.lotUrl).catch(() => null);
  if (!html) {
    return photoReadFields(null, 0, 'failed');
  }
  const photos = parseAuctionHouseLotPage(html).gone
    ? []
    : readLotPagePhotoUrls(html);
  if (photos.length === 0) {
    return photoReadFields(null, 0, 'no_photos');
  }
  const assessment = await screenPropertyCondition({
    ref: lot.id,
    address: lot.address,
    photoUrls: photos,
  });
  return photoReadFields(assessment, photos.length);
}

async function handle(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const started = Date.now();
  const now = new Date();

  // No model key: nothing can be read. No heartbeat, so the watchdog says so.
  if (!hasLlmProvider()) {
    return NextResponse.json({
      skipped: true,
      reason: 'No model provider key is set, so no photos can be read.',
    });
  }

  const since = new Date(now.getTime() - HISTORY_DAYS * 86_400_000);
  let lots: Awaited<ReturnType<typeof database.unsoldAuctionLot.findMany>>;
  let details: Awaited<ReturnType<typeof database.unsoldLotDetail.findMany>>;
  let reads: Array<{ subjectId: string; outcome: string; attempts: number }>;
  try {
    lots = await database.unsoldAuctionLot.findMany({
      where: { OR: [{ goneAt: null }, { lastSeenAt: { gte: since } }] },
      orderBy: { firstSeenAt: 'desc' },
      take: 1500,
    });
    details = await database.unsoldLotDetail.findMany({
      where: { lotId: { in: lots.map((l) => l.id) } },
    });
    reads = await database.photoConditionRead.findMany({
      where: { subject: 'unsold_lot' },
      select: { subjectId: true, outcome: true, attempts: true },
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    console.error('[cron/auction-unsold-photos] cannot read the store', err);
    return NextResponse.json({
      skipped: true,
      reason:
        code === 'P2021'
          ? 'A table this job needs does not exist yet. Run pnpm migrate.'
          : 'Could not read stored unsold lots.',
    });
  }

  const ranked = rankStoredUnsoldHomes({ lots, details, now });
  const plan = planUnsoldPhotoReads({
    lots,
    ranked,
    reads,
    pageGone: new Set(details.filter((d) => d.pageGone).map((d) => d.lotId)),
  });
  const attemptsByLot = new Map(reads.map((r) => [r.subjectId, r.attempts]));

  const tally: Record<PhotoReadOutcome, number> = {
    read: 0,
    no_photos: 0,
    failed: 0,
  };
  let notStarted = 0;
  for (const lot of plan.toRead) {
    if (Date.now() - started > BUDGET_MS) {
      notStarted++;
      continue;
    }
    const fields = await readOneLot(lot);
    tally[fields.outcome]++;
    const data = {
      ...fields,
      attempts: (attemptsByLot.get(lot.id) ?? 0) + 1,
    };
    await database.photoConditionRead.upsert({
      where: {
        subject_subjectId: { subject: 'unsold_lot', subjectId: lot.id },
      },
      create: { subject: 'unsold_lot', subjectId: lot.id, ...data },
      update: data,
    });
    await sleep(PAUSE_MS);
  }

  const note = `${tally.read} read, ${tally.no_photos} without photos, ${tally.failed} failed; ${plan.waiting + notStarted} waiting`;
  console.info(`[cron/auction-unsold-photos] ${note}`);

  // Done its work: nothing was due, or at least one page answered. Every
  // try failing is "ran but read nothing": no heartbeat, the watchdog shouts.
  const didItsWork =
    plan.toRead.length === 0 || tally.read + tally.no_photos > 0;
  if (didItsWork) {
    await recordCronHeartbeat('auction-unsold-photos', { note });
  }

  return NextResponse.json({
    success: didItsWork,
    runDate: now.toISOString(),
    due: plan.toRead.length + plan.waiting,
    ...tally,
    waiting: plan.waiting + notStarted,
  });
}

// Vercel cron sends GET; a manual run may POST.
export const GET = handle;
export const POST = handle;
