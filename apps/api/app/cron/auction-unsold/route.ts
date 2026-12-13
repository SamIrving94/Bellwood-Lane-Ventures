import { env } from '@/env';
import {
  UNSOLD_HOUSES,
  type UnsoldHouse,
  type UnsoldLot,
  getUnsoldLots,
  planUnsoldSync,
} from '@repo/auctions';
import { database } from '@repo/database';
import { outwardCode, scanDistrictsFromAreas } from '@repo/scouting';
import { NextResponse } from 'next/server';
import { recordCronHeartbeat } from '../_lib/heartbeat';

/**
 * /cron/auction-unsold — every morning.
 *
 * Reads the public "unsold lots" lists that Auction House UK and Clive
 * Emson keep for buyers, and stores each lot in UnsoldAuctionLot. Free: no
 * paid API and no model call, so unlike the scout it can run on a schedule.
 *
 * Why (founder, 13 Dec 2026: "we just aren't finding the right leads"). A
 * lot that failed under the hammer has what the scout's listings lack: a
 * full address, a seller who has already tried to sell fast, and a named
 * firm to ring. Before this, the package's "results" readers were stubs
 * and no lot was ever marked sold or unsold.
 *
 * What it does each run:
 *   - new lots are stored;
 *   - lots still listed get a fresh last-seen stamp (and any price change);
 *   - lots that have left a healthy list are stamped gone, never deleted;
 *   - if any NEW lot sits in one of the founder's scan areas, one card is
 *     raised (deduped per day). No areas set means no card: a national
 *     list of 400 lots is not a to-do.
 *
 * Contacts nobody. The route to the seller is the auctioneer, by phone or
 * a note the founder writes; nothing is drafted or sent from here.
 */

export const maxDuration = 300;

/** Addresses named on the founder's card. The rest are on the page. */
const CARD_SAMPLE = 5;

function pounds(pence: number): string {
  return `£${Math.round(pence / 100).toLocaleString('en-GB')}`;
}

function priceLine(lot: UnsoldLot): string {
  if (lot.availablePricePence !== null) {
    return `available at ${pounds(lot.availablePricePence)}`;
  }
  if (lot.guidePriceMinPence !== null) {
    return `guide ${pounds(lot.guidePriceMinPence)}`;
  }
  return 'no price shown';
}

async function handle(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const now = new Date();

  // What we already hold. A missing table (deployed before `pnpm migrate`)
  // is the expected quiet failure: say so and stop, having fetched nothing.
  let stored: Array<{
    id: string;
    sourceHouse: string;
    sourceLotRef: string;
    goneAt: Date | null;
    availablePricePence: number | null;
    guidePriceMinPence: number | null;
    guidePriceMaxPence: number | null;
  }>;
  try {
    stored = await database.unsoldAuctionLot.findMany({
      select: {
        id: true,
        sourceHouse: true,
        sourceLotRef: true,
        goneAt: true,
        availablePricePence: true,
        guidePriceMinPence: true,
        guidePriceMaxPence: true,
      },
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    console.error('[cron/auction-unsold] cannot read the store', err);
    return NextResponse.json({
      skipped: true,
      reason:
        code === 'P2021'
          ? 'The UnsoldAuctionLot table does not exist yet. Run pnpm migrate.'
          : 'Could not read stored unsold lots.',
    });
  }

  const storedByHouse = new Map<UnsoldHouse, typeof stored>();
  for (const house of UNSOLD_HOUSES) {
    storedByHouse.set(
      house,
      stored.filter((s) => s.sourceHouse === house)
    );
  }

  const results = await getUnsoldLots({
    knownRefs: {
      clive_emson: new Set(
        (storedByHouse.get('clive_emson') ?? []).map((s) => s.sourceLotRef)
      ),
    },
  });

  const created: UnsoldLot[] = [];
  const perHouse: Record<
    string,
    Record<string, number | boolean | string>
  > = {};
  for (const result of results) {
    console.info(`[cron/auction-unsold] ${result.note}`);
    const plan = planUnsoldSync(
      storedByHouse.get(result.sourceHouse) ?? [],
      result
    );
    if (plan.suspicious) {
      console.warn(
        `[cron/auction-unsold] ${result.sourceHouse}: the list shrank too far to trust. Nothing marked gone.`
      );
    }

    if (plan.create.length > 0) {
      await database.unsoldAuctionLot.createMany({
        data: plan.create.map((lot) => ({
          sourceHouse: lot.sourceHouse,
          sourceLotRef: lot.sourceLotRef,
          lotNumber: lot.lotNumber,
          branch: lot.branch,
          address: lot.address,
          postcode: lot.postcode,
          propertyType: lot.propertyType,
          summary: lot.summary,
          guidePriceMinPence: lot.guidePriceMinPence,
          guidePriceMaxPence: lot.guidePriceMaxPence,
          availablePricePence: lot.availablePricePence,
          auctionDate: lot.auctionDate,
          lotUrl: lot.lotUrl,
          firstSeenAt: now,
          lastSeenAt: now,
        })),
        // Two runs overlapping must not fail the second on the unique key.
        skipDuplicates: true,
      });
      created.push(...plan.create);
    }
    if (plan.seenIds.length > 0) {
      await database.unsoldAuctionLot.updateMany({
        where: { id: { in: plan.seenIds } },
        data: { lastSeenAt: now, goneAt: null },
      });
    }
    for (const change of plan.priceChanges) {
      await database.unsoldAuctionLot.update({
        where: { id: change.id },
        data: {
          availablePricePence: change.availablePricePence,
          guidePriceMinPence: change.guidePriceMinPence,
          guidePriceMaxPence: change.guidePriceMaxPence,
        },
      });
    }
    if (plan.goneIds.length > 0) {
      await database.unsoldAuctionLot.updateMany({
        where: { id: { in: plan.goneIds } },
        data: { goneAt: now },
      });
    }

    perHouse[result.sourceHouse] = {
      ok: result.ok,
      listed: result.listed.length,
      created: plan.create.length,
      stillListed: plan.seenIds.length,
      priceChanges: plan.priceChanges.length,
      gone: plan.goneIds.length,
      waiting: result.waiting,
      dropped: result.dropped,
      suspicious: plan.suspicious,
      note: result.note,
    };
  }

  // Which of the new lots are in the founder's own areas. Best-effort: an
  // unreadable setting costs the card, not the run.
  let districts = new Set<string>();
  try {
    const areas = await database.setting.findUnique({
      where: { key: 'scouting.areas' },
    });
    districts = scanDistrictsFromAreas(areas?.value);
  } catch (err) {
    console.warn('[cron/auction-unsold] failed to read scouting.areas', err);
  }
  const inArea = created.filter((lot) => {
    const district = outwardCode(lot.postcode);
    return district !== null && districts.has(district);
  });

  const allFailed = results.every((r) => !r.ok);
  const summary = allFailed
    ? 'Unsold-lot check: no auction house list could be read'
    : `Unsold-lot check: ${created.length} new lot${created.length === 1 ? '' : 's'} (${inArea.length} in your areas)`;
  const event = await database.agentEvent.create({
    data: {
      agent: 'scout',
      eventType: 'unsold_lots_checked',
      summary,
      count: created.length,
      payload: {
        created: created.length,
        inArea: inArea.length,
        scanDistricts: districts.size,
        perHouse,
      },
    },
  });

  if (inArea.length > 0) {
    const sample = inArea
      .slice(0, CARD_SAMPLE)
      .map((lot) => `${lot.address} (${priceLine(lot)})`)
      .join(' | ');
    try {
      await database.founderAction.create({
        data: {
          type: 'review_leads',
          priority: 'medium',
          title: `${inArea.length} unsold auction lot${inArea.length === 1 ? '' : 's'} in your areas`,
          description: `${inArea.length === 1 ? 'This lot' : 'These lots'} went to auction and did not sell. The auction house is inviting offers, so the person to ring is the auctioneer. Open Auctions to see ${inArea.length === 1 ? 'it' : 'them all'}. ${sample}`,
          agent: 'scout',
          agentEventId: event.id,
          // One card a day at most; a second run the same day adds nothing.
          dedupKey: `unsold-lots:${now.toISOString().slice(0, 10)}`,
          metadata: {
            unsoldLotCount: inArea.length,
            link: '/auctions',
            lots: inArea.slice(0, 25).map((lot) => ({
              sourceHouse: lot.sourceHouse,
              sourceLotRef: lot.sourceLotRef,
              postcode: lot.postcode,
            })),
          },
        },
      });
    } catch (err) {
      // A unique dedupKey clash on a same-day replay is the quiet path.
      console.warn('[cron/auction-unsold] founder card not created', err);
    }
  }

  // Only when at least one house's list was read. A run where every list
  // failed, or the table is not migrated yet (the skip above), leaves no
  // heartbeat, so the watchdog says the check has gone quiet.
  if (!allFailed) {
    await recordCronHeartbeat('auction-unsold', {
      note: `${created.length} new, ${inArea.length} in your areas`,
    });
  }

  return NextResponse.json({
    success: !allFailed,
    runDate: now.toISOString(),
    created: created.length,
    inArea: inArea.length,
    scanDistricts: districts.size,
    perHouse,
  });
}

// Vercel cron sends GET; a manual run may POST.
export const GET = handle;
export const POST = handle;
