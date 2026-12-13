import type { UnsoldRow } from '@/app/(authenticated)/auctions/unsold-table';
// The pure files, by path: the package's index also loads its fetchers,
// which are server-only and would stop this being tested on its own.
import { rankStoredUnsoldHomes } from '@repo/auctions/src/unsold-rank';
import type { LocalSalesEvidence } from '@repo/property-data';
import { outwardCode } from '@repo/scouting/src/track';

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

export interface StoredPhotoRead {
  subjectId: string;
  outcome: string;
  condition: string | null;
  flags: string[];
  rationale: string | null;
  confidence: number | null;
  photosRead: number;
  photosFound: number;
}

/** Only a successful read is shown; "no photos" and failures are not. */
function photoReadOf(
  read: StoredPhotoRead | undefined
): UnsoldRow['photoRead'] {
  if (!read || read.outcome !== 'read' || !read.condition) {
    return null;
  }
  return {
    condition: read.condition,
    flags: read.flags,
    rationale: read.rationale,
    confidence: read.confidence,
    photosRead: read.photosRead,
    photosFound: read.photosFound,
  };
}

/** Same-postcode sales shown on a row. The rest are one click away. */
const SAME_POSTCODE_SHOWN = 3;

export function buildUnsoldRows(input: {
  lots: readonly StoredUnsoldLot[];
  details: readonly StoredUnsoldDetail[];
  /** The founder's scan districts, e.g. "M40". */
  districts: ReadonlySet<string>;
  now: Date;
  /** Photo condition reads for lots (PhotoConditionRead, subject unsold_lot). */
  photoReads?: readonly StoredPhotoRead[];
}): UnsoldRow[] {
  const detailByLot = new Map(input.details.map((d) => [d.lotId, d]));
  const photoByLot = new Map(
    (input.photoReads ?? []).map((r) => [r.subjectId, r])
  );
  // The same ranking the photo-reading job uses, so both agree on which
  // homes are "Worth a call".
  const ranked = rankStoredUnsoldHomes({
    lots: input.lots,
    details: input.details,
    now: input.now,
  });

  return input.lots.flatMap((l) => {
    const entry = ranked.get(l.id);
    if (!entry) {
      // An older listing of a home shown under its newest one, or a
      // listing that has left its list.
      return [];
    }
    const { home, rank, lastAuctionDate } = entry;
    const detail = detailByLot.get(l.id);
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
        photoRead: photoReadOf(photoByLot.get(l.id)),
      },
    ];
  });
}
