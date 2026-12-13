/**
 * @repo/auctions — Free UK Auction Data Scraper
 *
 * Aggregates upcoming lots + past results from free public auction
 * catalogues. Skips EIG (the paid industry standard) on purpose.
 *
 * Sources:
 *   - Auction House UK (nationwide)
 *   - Allsop (nationwide; ~300+ lots/sale, carries whole blocks + prime London)
 *   - Savills (nationwide)
 *   - Clive Emson (southern England)
 *
 * Usage:
 *   import { getUpcomingAuctions } from '@repo/auctions';
 *   const lots = await getUpcomingAuctions({ maxGuidePricePence: 100_000_00 });
 */

import 'server-only';

import {
  fetchAuctionHouseUKUpcoming,
  fetchAuctionHouseUKResults,
} from './sources/auction-house';
import { fetchAllsopUpcoming } from './sources/allsop';
import { fetchSavillsUpcoming, fetchSavillsResults } from './sources/savills';
import {
  fetchCliveEmsonUpcoming,
  fetchCliveEmsonResults,
} from './sources/clive-emson';
import type { AuctionLot, AuctionResult, AuctionFilters } from './types';

export type {
  AuctionLot,
  AuctionResult,
  AuctionFilters,
  AuctionHouse,
  PropertyType,
  VisualAssessment,
  VisualCondition,
  VisualFlag,
} from './types';

export { screenAuctionLot, screenPropertyCondition } from './lot-screener';

// Unsold lots: the houses' own public "still available" lists. See unsold.ts.
export {
  UNSOLD_HOUSES,
  getUnsoldLots,
  planUnsoldSync,
  type StoredUnsoldLot,
  type UnsoldHouse,
  type UnsoldLot,
  type UnsoldSourceResult,
  type UnsoldSyncPlan,
} from './unsold';
// What each unsold lot's own page says, and which lots are worth a call.
export {
  type LotPageJob,
  type LotPagesResult,
  readAuctionHouseLotPages,
} from './unsold-detail';
export { fetchUnsoldHtml } from './unsold-shared';
export {
  type AuctionHouseLotPage,
  parseAuctionHouseLotPage,
  readLotPagePhotoUrls,
} from './sources/auction-house-lot-page';
export {
  UNSOLD_CAUTIONS,
  UNSOLD_SIGNALS,
  UNSOLD_SIGNAL_LABELS,
  type UnsoldSignal,
  readRentPerYearPence,
  readUnsoldSignals,
} from './unsold-signals';
export {
  PHOTO_READS_PER_RUN,
  PHOTO_READ_MAX_ATTEMPTS,
  type ExistingPhotoRead,
  type PhotoReadCandidateLot,
  type PhotoReadOutcome,
  type PhotoReadPlan,
  photoReadFields,
  planUnsoldPhotoReads,
} from './unsold-photos';
export {
  WORTH_A_CALL_SCORE,
  type UnsoldHome,
  type UnsoldHomeKind,
  type UnsoldListingRow,
  type UnsoldRank,
  type UnsoldRankInput,
  type RankableUnsoldDetail,
  type RankableUnsoldLot,
  type RankedUnsoldHome,
  groupUnsoldHomes,
  rankStoredUnsoldHomes,
  rankUnsoldHome,
  unsoldAskPence,
  unsoldHomeKey,
  unsoldHomeKind,
} from './unsold-rank';

/**
 * Fetch upcoming auction lots across all free sources, apply filters,
 * and return a de-duplicated list.
 */
export async function getUpcomingAuctions(
  filters: AuctionFilters = {}
): Promise<AuctionLot[]> {
  const sources = filters.sourceHouses ?? [
    'auction_house_uk',
    'allsop',
    'savills',
    'clive_emson',
  ];

  const jobs: Promise<AuctionLot[]>[] = [];
  if (sources.includes('auction_house_uk'))
    jobs.push(fetchAuctionHouseUKUpcoming());
  if (sources.includes('allsop')) jobs.push(fetchAllsopUpcoming());
  if (sources.includes('savills')) jobs.push(fetchSavillsUpcoming());
  if (sources.includes('clive_emson')) jobs.push(fetchCliveEmsonUpcoming());

  const settled = await Promise.allSettled(jobs);
  const all: AuctionLot[] = [];
  const failures: string[] = [];
  for (const [i, r] of settled.entries()) {
    if (r.status === 'fulfilled') {
      all.push(...r.value);
    } else {
      // A silently dropped rejection is indistinguishable from a quiet market
      // — for months two sources were stubs returning nothing, so "zero lots"
      // was the steady state and a total failure of the only live source
      // would never have surfaced. All four are live now (Savills and Clive
      // Emson via LLM extraction); the guard stays.
      failures.push(sources[i] ?? `source_${i}`);
      console.error(
        `[auctions] source ${sources[i] ?? i} failed:`,
        r.reason instanceof Error ? r.reason.message : r.reason
      );
    }
  }

  if (failures.length === settled.length && settled.length > 0) {
    throw new Error(
      `all auction sources failed: ${failures.join(', ')} — refusing to report zero lots as a normal result`
    );
  }

  return applyFilters(all, filters);
}

/**
 * Fetch past auction results — useful for back-testing and AVM calibration.
 *
 * NOT WIRED, AND EMPTY: all three per-house results functions are stubs
 * that return []. Nothing calls this. To find lots that failed to sell,
 * use `getUnsoldLots` (unsold.ts), which reads the lists the houses keep
 * for that purpose.
 */
export async function getPastAuctionResults(
  filters: AuctionFilters = {}
): Promise<AuctionResult[]> {
  const sources = filters.sourceHouses ?? [
    'auction_house_uk',
    'savills',
    'clive_emson',
  ];

  const jobs: Promise<AuctionResult[]>[] = [];
  if (sources.includes('auction_house_uk'))
    jobs.push(fetchAuctionHouseUKResults());
  if (sources.includes('savills')) jobs.push(fetchSavillsResults());
  if (sources.includes('clive_emson')) jobs.push(fetchCliveEmsonResults());

  const settled = await Promise.allSettled(jobs);
  const all: AuctionResult[] = [];
  for (const r of settled) {
    if (r.status === 'fulfilled') all.push(...r.value);
  }

  // Filters typed for AuctionLot apply to AuctionResult too (it extends it)
  return applyFilters(all, filters);
}

function applyFilters<T extends AuctionLot>(lots: T[], f: AuctionFilters): T[] {
  return lots.filter((lot) => {
    if (f.fromDate && lot.auctionDate < new Date(f.fromDate)) return false;
    if (f.toDate && lot.auctionDate > new Date(f.toDate)) return false;

    if (f.propertyTypes && !f.propertyTypes.includes(lot.propertyType))
      return false;

    if (f.postcodeAreas && f.postcodeAreas.length > 0) {
      const area = lot.postcode.split(' ')[0] ?? '';
      const letters = area.replace(/[0-9]/g, '');
      const match = f.postcodeAreas.some(
        (p) => area.startsWith(p) || letters === p
      );
      if (!match) return false;
    }

    if (f.maxGuidePricePence != null && lot.guidePriceMinPence != null) {
      if (lot.guidePriceMinPence > f.maxGuidePricePence) return false;
    }
    if (f.minGuidePricePence != null && lot.guidePriceMaxPence != null) {
      if (lot.guidePriceMaxPence < f.minGuidePricePence) return false;
    }

    return true;
  });
}
