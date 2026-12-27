// The pure files, by path: the package's index also loads its fetchers,
// which are server-only and would stop this being tested on its own.
import {
  groupUnsoldHomes,
  rankUnsoldHome,
} from '@repo/auctions/src/unsold-rank';
import {
  UNSOLD_SIGNALS,
  type UnsoldSignal,
} from '@repo/auctions/src/unsold-signals';
import type { LocalSalesEvidence } from '@repo/property-data';
import { outwardCode } from '@repo/scouting/src/track';

export type UnsoldRow = {
  id: string;
  sourceHouse: string;
  branch: string | null;
  lotNumber: string | null;
  address: string;
  postcode: string;
  propertyType: string;
  summary: string | null;
  guidePriceMinPence: number | null;
  guidePriceMaxPence: number | null;
  availablePricePence: number | null;
  auctionDate: string | null;
  lotUrl: string;
  firstSeenAt: string;
  status: string;
  /** In one of the founder's scan areas (Settings → Scouting). */
  inArea: boolean;
  /** Orders the list. Not a valuation. See @repo/auctions unsold-rank. */
  score: number;
  worthACall: boolean;
  /** Why it scored, in plain words. */
  reasons: string[];
  /** What the lot page warns about. */
  cautions: string[];
  /** The auctioneer's own one-line summary. */
  headline: string | null;
  tenure: string | null;
  branchPhone: string | null;
  rentPerYearPence: number | null;
  /** The ask at each sale it failed at, oldest first. */
  askHistoryPence: number[];
  /** Recorded Land Registry sales nearby. */
  local: {
    kind: string;
    count: number;
    medianPence: number;
    samePostcode: Array<{ pricePence: number; date: string }>;
  } | null;
};

/**
 * Turn stored unsold lots into the rows /auctions shows, ranked.
 *
 * Kept out of the page so it can be tested without a database: this is
 * where a home listed at two sales becomes ONE row that "failed at 2
 * sales", and where each row gets its score and its reasons.
 *
 * Takes every stored listing, including ones that have left their list,
 * and returns one row per home that is still on a list. A lot with no
 * detail yet (the page-reading job has not reached it) still gets a row,
 * scored on what is known.
 */

export interface StoredUnsoldLot {
  id: string;
  sourceHouse: string;
  branch: string | null;
  lotNumber: string | null;
  address: string;
  postcode: string;
  propertyType: string;
  summary: string | null;
  guidePriceMinPence: number | null;
  guidePriceMaxPence: number | null;
  availablePricePence: number | null;
  auctionDate: Date | null;
  lotUrl: string;
  firstSeenAt: Date;
  goneAt: Date | null;
  status: string;
}

export interface StoredUnsoldDetail {
  lotId: string;
  headline: string | null;
  tenure: string | null;
  branchPhone: string | null;
  signals: string[];
  rentPerYearPence: number | null;
  pageGone: boolean;
  /** LocalSalesEvidence as stored (Json). */
  localSales: unknown;
}

/** Same-postcode sales shown on a row. The rest are one click away. */
const SAME_POSTCODE_SHOWN = 3;

function askOf(lot: StoredUnsoldLot): number | null {
  return lot.availablePricePence ?? lot.guidePriceMinPence;
}

export function buildUnsoldRows(input: {
  lots: readonly StoredUnsoldLot[];
  details: readonly StoredUnsoldDetail[];
  /** The founder's scan districts, e.g. "M40". */
  districts: ReadonlySet<string>;
  now: Date;
}): UnsoldRow[] {
  const detailByLot = new Map(input.details.map((d) => [d.lotId, d]));
  const homes = groupUnsoldHomes(
    input.lots.map((l) => ({
      id: l.id,
      sourceHouse: l.sourceHouse,
      address: l.address,
      auctionDate: l.auctionDate,
      firstSeenAt: l.firstSeenAt,
      goneAt: l.goneAt,
      askPence: askOf(l),
    }))
  );
  const homeByLot = new Map(homes.map((h) => [h.id, h]));

  return input.lots.flatMap((l) => {
    const home = homeByLot.get(l.id);
    if (!home) {
      // An older listing of a home shown under its newest one, or a
      // listing that has left its list.
      return [];
    }
    const detail = detailByLot.get(l.id);
    const signals = (detail?.signals ?? []).filter((s): s is UnsoldSignal =>
      (UNSOLD_SIGNALS as readonly string[]).includes(s)
    );
    const stored = (detail?.localSales ?? null) as LocalSalesEvidence | null;
    const local =
      stored && typeof stored.medianPence === 'number'
        ? {
            kind: stored.kind,
            count: stored.count,
            medianPence: stored.medianPence,
            samePostcode: (stored.samePostcode ?? [])
              .slice(0, SAME_POSTCODE_SHOWN)
              .map((sale) => ({
                pricePence: sale.pricePence,
                date: sale.date,
              })),
          }
        : null;
    const lastAuctionDate = home.lastAuctionDate ?? l.auctionDate;
    const rank = rankUnsoldHome({
      propertyType: l.propertyType,
      summary: l.summary,
      tenure: detail?.tenure ?? null,
      signals,
      pageGone: detail?.pageGone ?? false,
      failedSales: home.failedSales,
      askHistoryPence: home.askHistoryPence,
      lastAuctionDate,
      askPence: askOf(l),
      local: local
        ? { medianPence: local.medianPence, count: local.count }
        : null,
      now: input.now,
    });
    const district = outwardCode(l.postcode);
    return [
      {
        id: l.id,
        sourceHouse: l.sourceHouse,
        branch: l.branch,
        lotNumber: l.lotNumber,
        address: l.address,
        postcode: l.postcode,
        propertyType: l.propertyType,
        summary: l.summary,
        guidePriceMinPence: l.guidePriceMinPence,
        guidePriceMaxPence: l.guidePriceMaxPence,
        availablePricePence: l.availablePricePence,
        auctionDate: lastAuctionDate ? lastAuctionDate.toISOString() : null,
        lotUrl: l.lotUrl,
        firstSeenAt: l.firstSeenAt.toISOString(),
        status: l.status,
        inArea: district !== null && input.districts.has(district),
        score: rank.score,
        worthACall: rank.worthACall,
        reasons: rank.reasons,
        cautions: rank.cautions,
        headline: detail?.headline ?? null,
        tenure: detail?.tenure ?? null,
        branchPhone: detail?.branchPhone ?? null,
        rentPerYearPence: detail?.rentPerYearPence ?? null,
        askHistoryPence: home.askHistoryPence,
        local,
      },
    ];
  });
}
