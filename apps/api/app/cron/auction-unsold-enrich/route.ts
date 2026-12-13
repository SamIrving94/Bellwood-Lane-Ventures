import { env } from '@/env';
import {
  type AuctionHouseLotPage,
  readAuctionHouseLotPages,
  readRentPerYearPence,
  readUnsoldSignals,
  unsoldHomeKind,
} from '@repo/auctions';
import { type Prisma, database } from '@repo/database';
import {
  localSalesEvidence,
  postcodeSector,
  readBulkSalesForSectors,
} from '@repo/property-data';
import { NextResponse } from 'next/server';
import { recordCronHeartbeat } from '../_lib/heartbeat';

/**
 * /cron/auction-unsold-enrich — every morning, after /cron/auction-unsold.
 *
 * The first job stores the unsold lists: an address and a guide. This one
 * adds what decides who to ring, into UnsoldLotDetail:
 *
 *   1. what each lot's own page says (executor or receiver sale, vacant,
 *      needs work, tenure, the branch's phone number, the sale date);
 *   2. recorded Land Registry sales of the same kind of home nearby.
 *
 * /auctions ranks the lots from those two and prints the reasons.
 *
 * Why (founder, 13 Dec 2026, on a hand-made shortlist of that day's 445
 * lots: "how do we get this to be more automated and show up in the app,
 * this is what we want to see"). Free and without a model: the lot pages
 * are public, the sold prices are the Land Registry's open files.
 *
 * Each lot's page is read ONCE, when the lot is new, three at a time with
 * a pause. The first run has the whole list to read and will not finish
 * it; what is left waits for the next morning and is counted in the reply.
 *
 * The sold prices are for SORTING the list. They are never a valuation,
 * never an offer, and nothing here reaches the AVM.
 *
 * Contacts nobody.
 */

export const maxDuration = 300;

/** Time for lot pages, leaving the rest of the run for the sold prices. */
const PAGE_BUDGET_MS = 140_000;
/** Sold prices change monthly; a lot's figures are refreshed at this age. */
const LOCAL_SALES_MAX_AGE_DAYS = 30;
/** The current year's file may not be published this early in the year. */
const CURRENT_YEAR_FILE_EXPECTED_FROM_MONTH = 2; // March, zero-based
const WRITE_CHUNK = 10;
const DAY_MS = 86_400_000;

async function inChunks<T>(
  items: readonly T[],
  write: (item: T) => Promise<unknown>
): Promise<void> {
  for (let i = 0; i < items.length; i += WRITE_CHUNK) {
    await Promise.all(items.slice(i, i + WRITE_CHUNK).map(write));
  }
}

function detailFromPage(page: AuctionHouseLotPage, now: Date) {
  return {
    headline: page.headline,
    tenure: page.tenure,
    branchPhone: page.phone,
    signals: page.signals,
    rentPerYearPence: page.rentPerYearPence,
    epcRating: page.epcRating,
    pageGone: page.gone,
    detailReadAt: now,
  };
}

async function handle(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const now = new Date();

  // Both tables. Either missing (deployed before `pnpm migrate`) is the
  // expected quiet failure: say so and stop, having fetched nothing.
  let lots: Array<{
    id: string;
    sourceHouse: string;
    lotUrl: string;
    postcode: string;
    propertyType: string;
    summary: string | null;
    auctionDate: Date | null;
    firstSeenAt: Date;
  }>;
  let details: Array<{
    lotId: string;
    detailReadAt: Date | null;
    localSalesAt: Date | null;
  }>;
  try {
    lots = await database.unsoldAuctionLot.findMany({
      where: { goneAt: null },
      orderBy: { firstSeenAt: 'desc' },
      select: {
        id: true,
        sourceHouse: true,
        lotUrl: true,
        postcode: true,
        propertyType: true,
        summary: true,
        auctionDate: true,
        firstSeenAt: true,
      },
    });
    details = await database.unsoldLotDetail.findMany({
      where: { lotId: { in: lots.map((l) => l.id) } },
      select: { lotId: true, detailReadAt: true, localSalesAt: true },
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    console.error('[cron/auction-unsold-enrich] cannot read the store', err);
    return NextResponse.json({
      skipped: true,
      reason:
        code === 'P2021'
          ? 'A table this job needs does not exist yet. Run pnpm migrate.'
          : 'Could not read stored unsold lots.',
    });
  }
  const detailByLot = new Map(details.map((d) => [d.lotId, d]));
  const unread = lots.filter((l) => !detailByLot.get(l.id)?.detailReadAt);

  // ── 1. Clive Emson: the list heading is the description ──────────────
  // Its lot page was already opened once, for the address, ten seconds
  // apart as its robots.txt asks. The heading carries the signals
  // ("VACANT …", "FOR REPAIR AND MODERNISATION"), so no second visit.
  const fromHeading = unread.filter((l) => l.sourceHouse === 'clive_emson');
  await inChunks(fromHeading, (lot) => {
    const data = {
      headline: lot.summary,
      signals: readUnsoldSignals(lot.summary),
      rentPerYearPence: readRentPerYearPence(lot.summary),
      detailReadAt: now,
    };
    return database.unsoldLotDetail.upsert({
      where: { lotId: lot.id },
      create: { lotId: lot.id, ...data },
      update: data,
    });
  });

  // ── 2. Auction House UK: open each new lot's page ────────────────────
  const pageJobs = unread.filter((l) => l.sourceHouse === 'auction_house_uk');
  const pages = await readAuctionHouseLotPages(pageJobs, {
    budgetMs: PAGE_BUDGET_MS,
  });
  const lotById = new Map(lots.map((l) => [l.id, l]));
  await inChunks(pages.read, async ({ id, page }) => {
    const data = detailFromPage(page, now);
    await database.unsoldLotDetail.upsert({
      where: { lotId: id },
      create: { lotId: id, ...data },
      update: data,
    });
    // The list does not print the sale date; the page does.
    if (page.auctionDate && !lotById.get(id)?.auctionDate) {
      await database.unsoldAuctionLot.update({
        where: { id },
        data: { auctionDate: page.auctionDate },
      });
    }
  });
  const pagesGone = pages.read.filter((p) => p.page.gone).length;
  console.info(
    `[cron/auction-unsold-enrich] lot pages: ${pages.read.length} read (${pagesGone} taken down), ${pages.failed} failed, ${pages.waiting} waiting; ${fromHeading.length} from a Clive Emson heading`
  );

  // ── 3. Recorded sales near each home ──────────────────────────────────
  const staleBefore = now.getTime() - LOCAL_SALES_MAX_AGE_DAYS * DAY_MS;
  const homes = lots.flatMap((lot) => {
    const kind = unsoldHomeKind(lot.propertyType, lot.summary);
    const sector = postcodeSector(lot.postcode);
    const at = detailByLot.get(lot.id)?.localSalesAt;
    return kind && sector && !(at && at.getTime() > staleBefore)
      ? [{ id: lot.id, postcode: lot.postcode, kind, sector }]
      : [];
  });

  let salesWritten = 0;
  let salesNote = 'no home needed sold prices';
  let salesFailed = false;
  if (homes.length > 0) {
    const year = now.getUTCFullYear();
    const bulk = await readBulkSalesForSectors({
      sectors: new Set(homes.map((h) => h.sector)),
      years: [year - 1, year],
    });
    // Last year's file must be there. This year's may not be published in
    // January and February; later than that, its absence is a failed read.
    const currentYearMissingIsFine =
      now.getUTCMonth() < CURRENT_YEAR_FILE_EXPECTED_FROM_MONTH;
    const usable =
      !bulk.failedYears.includes(year - 1) &&
      (!bulk.failedYears.includes(year) || currentYearMissingIsFine);
    if (usable) {
      await inChunks(homes, (home) => {
        const evidence = localSalesEvidence(home, bulk);
        if (!evidence) {
          return Promise.resolve();
        }
        salesWritten++;
        const data = {
          localSales: evidence as unknown as Prisma.InputJsonValue,
          localSalesAt: now,
        };
        return database.unsoldLotDetail.upsert({
          where: { lotId: home.id },
          create: { lotId: home.id, signals: [], ...data },
          update: data,
        });
      });
      salesNote = `sold prices for ${salesWritten} homes from ${bulk.linesRead.toLocaleString('en-GB')} Land Registry sales (to ${bulk.newestDate ?? 'unknown'})`;
    } else {
      salesFailed = true;
      salesNote = `Land Registry file not read for ${bulk.failedYears.join(', ')}; no sold prices written`;
    }
    console.info(`[cron/auction-unsold-enrich] ${salesNote}`);
  }

  // Every page failing, or the sold-price files failing, is "ran but read
  // nothing". Leave no heartbeat so the watchdog says it has gone quiet.
  const pagesFailedOutright =
    pageJobs.length > 0 && pages.read.length === 0 && pages.failed > 0;
  const didItsWork = !(pagesFailedOutright || salesFailed);
  if (didItsWork) {
    await recordCronHeartbeat('auction-unsold-enrich', {
      note: `${pages.read.length} lot pages read, ${pages.waiting} waiting; ${salesNote}`,
    });
  }

  return NextResponse.json({
    success: didItsWork,
    runDate: now.toISOString(),
    openLots: lots.length,
    lotPages: {
      wanted: pageJobs.length,
      read: pages.read.length,
      takenDown: pagesGone,
      failed: pages.failed,
      waiting: pages.waiting,
    },
    fromCliveEmsonHeading: fromHeading.length,
    soldPrices: { homes: homes.length, written: salesWritten, note: salesNote },
  });
}

// Vercel cron sends GET; a manual run may POST.
export const GET = handle;
export const POST = handle;
