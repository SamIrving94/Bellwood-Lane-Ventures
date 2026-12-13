/**
 * Unsold auction lots — the free route.
 *
 * ## Why this exists
 *
 * A lot that failed to sell under the hammer is the rare lead with all
 * three things the scout's listings lack: a full address, a seller who has
 * already tried to sell fast, and a named person to ring (the auctioneer).
 * The auction houses publish these lots themselves, on purpose, so buyers
 * make an offer after the sale. This module reads those public lists.
 *
 * ## What it found when it was written (13 Dec 2026)
 *
 * The "results" functions in this package (`getPastAuctionResults`) were
 * stubs that returned nothing, so no stored lot was ever marked sold or
 * unsold. Rather than infer "unsold" from a results table, we read the
 * page each house keeps for exactly this:
 *
 *   - Auction House UK  /unsold                       418 lots, one page
 *   - Clive Emson       /properties/unsold-lots-…     27 lots, list + lot page
 *
 * Both are plain HTML, both allowed by the site's robots.txt, both read
 * with code (no model). Savills prints "Available at £x" inside each past
 * auction's results and Allsop loads its results with JavaScript: neither
 * is read here yet.
 *
 * ## Rules
 *
 *   - Never guess. A lot with no UK postcode on the page is dropped and
 *     counted, never stored with a made-up one (CLAUDE.md: never fabricate
 *     identifiers). The auction date is null when the page does not print
 *     it; it is never "21 days from now".
 *   - A lot's id is the house's own stable id (the number in its URL), not
 *     its lot number, which repeats every sale.
 *   - A failed or empty read marks nothing as gone. Only a healthy list
 *     can say a lot has left it (`planUnsoldSync`).
 */

import 'server-only';

import { fetchAuctionHouseUKUnsold } from './sources/auction-house-unsold';
import { fetchCliveEmsonUnsold } from './sources/clive-emson-unsold';
import {
  UNSOLD_HOUSES,
  type UnsoldFetchDeps,
  type UnsoldHouse,
  type UnsoldLot,
  type UnsoldSourceResult,
} from './unsold-shared';

export * from './unsold-shared';

// ───────────────────────────────────────────────────────────────────────────
// Fetch every house
// ───────────────────────────────────────────────────────────────────────────

export interface GetUnsoldLotsInput {
  /**
   * Refs already stored, per house. A house that needs a second page per
   * lot (Clive Emson) only opens it for lots not in here.
   */
  knownRefs?: Partial<Record<UnsoldHouse, ReadonlySet<string>>>;
  houses?: readonly UnsoldHouse[];
  deps?: UnsoldFetchDeps;
}

/**
 * Read every house's unsold list. Never throws: a house that fails comes
 * back `ok: false` with an empty list, and the caller leaves its stored
 * lots alone.
 */
export async function getUnsoldLots(
  input: GetUnsoldLotsInput = {}
): Promise<UnsoldSourceResult[]> {
  const houses = input.houses ?? UNSOLD_HOUSES;
  const jobs = houses.map(async (house): Promise<UnsoldSourceResult> => {
    try {
      if (house === 'auction_house_uk') {
        return await fetchAuctionHouseUKUnsold(input.deps);
      }
      return await fetchCliveEmsonUnsold({
        knownRefs: input.knownRefs?.clive_emson,
        deps: input.deps,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[auctions/unsold] ${house} threw:`, message);
      return {
        sourceHouse: house,
        ok: false,
        listed: [],
        lots: [],
        waiting: 0,
        dropped: 0,
        note: `${house}: failed (${message})`,
      };
    }
  });
  return await Promise.all(jobs);
}

// ───────────────────────────────────────────────────────────────────────────
// Sync plan (pure)
// ───────────────────────────────────────────────────────────────────────────

/** What the store already holds for one house. */
export interface StoredUnsoldLot {
  id: string;
  sourceLotRef: string;
  /** Set when the lot left the house's list. */
  goneAt: Date | null;
  availablePricePence: number | null;
  guidePriceMinPence: number | null;
  guidePriceMaxPence: number | null;
}

export interface UnsoldSyncPlan {
  /** New lots to store. */
  create: UnsoldLot[];
  /** Stored lots still on the list: stamp last-seen, clear any gone stamp. */
  seenIds: string[];
  /** Stored lots whose printed price moved. */
  priceChanges: Array<{
    id: string;
    availablePricePence: number | null;
    guidePriceMinPence: number | null;
    guidePriceMaxPence: number | null;
  }>;
  /** Stored, open lots no longer on the list: sold after, or withdrawn. */
  goneIds: string[];
  /**
   * The list shrank so far, so fast, that it is more likely a broken page
   * than a clear-out. Nothing is marked gone when this is set.
   */
  suspicious: boolean;
}

/** Below this share of our open lots, a list is treated as a broken read. */
const MIN_SHARE_TO_TRUST = 0.3;
/** …but only once we hold enough lots for a share to mean anything. */
const MIN_OPEN_FOR_SHARE_CHECK = 10;

/**
 * Work out what one house's read changes in the store. Pure: no clock, no
 * database.
 *
 * The one judgment in here is when to believe a lot has LEFT the list. A
 * lot is marked gone only when the read was healthy (`ok`) and the list
 * still holds a believable share of what we had. A site that returns a
 * half-rendered page must not wipe the board.
 */
export function planUnsoldSync(
  stored: readonly StoredUnsoldLot[],
  result: UnsoldSourceResult
): UnsoldSyncPlan {
  const plan: UnsoldSyncPlan = {
    create: [],
    seenIds: [],
    priceChanges: [],
    goneIds: [],
    suspicious: false,
  };
  if (!result.ok) {
    return plan;
  }

  const storedByRef = new Map(stored.map((s) => [s.sourceLotRef, s]));
  const listedRefs = new Set(result.listed.map((l) => l.sourceLotRef));
  const fullByRef = new Map(result.lots.map((l) => [l.sourceLotRef, l]));

  for (const listing of result.listed) {
    const have = storedByRef.get(listing.sourceLotRef);
    const full = fullByRef.get(listing.sourceLotRef);
    if (!have) {
      if (full) {
        plan.create.push(full);
      }
      continue;
    }
    plan.seenIds.push(have.id);
    // A full read carries the guide as well; a list row only the "available
    // at" price. Keep what we hold when the page is silent.
    const next = {
      availablePricePence:
        full?.availablePricePence ??
        listing.availablePricePence ??
        have.availablePricePence,
      guidePriceMinPence: full
        ? full.guidePriceMinPence
        : have.guidePriceMinPence,
      guidePriceMaxPence: full
        ? full.guidePriceMaxPence
        : have.guidePriceMaxPence,
    };
    if (
      next.availablePricePence !== have.availablePricePence ||
      next.guidePriceMinPence !== have.guidePriceMinPence ||
      next.guidePriceMaxPence !== have.guidePriceMaxPence
    ) {
      plan.priceChanges.push({ id: have.id, ...next });
    }
  }

  const open = stored.filter((s) => s.goneAt === null);
  const missing = open.filter((s) => !listedRefs.has(s.sourceLotRef));
  const stillListed = open.length - missing.length;
  if (
    open.length >= MIN_OPEN_FOR_SHARE_CHECK &&
    stillListed / open.length < MIN_SHARE_TO_TRUST
  ) {
    plan.suspicious = true;
    return plan;
  }
  plan.goneIds = missing.map((s) => s.id);
  return plan;
}
