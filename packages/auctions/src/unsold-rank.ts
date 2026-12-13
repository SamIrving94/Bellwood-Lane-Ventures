/**
 * Which unsold lots are worth a call — plain rules, no model.
 *
 * ## Why this exists
 *
 * The founder read a hand-made shortlist on 13 Dec 2026 ("this is what we
 * want to see") and asked for it in the app every morning. These are the
 * same rules, written down so the page can show WHY a lot is near the top:
 * a seller under pressure, a home an investor can lend against, a guide
 * that has already failed, and recorded local sales well above it.
 *
 * ## Rules
 *
 *   - The score only ORDERS the list. It is not a valuation and no price
 *     is derived from it. The local sold figure is a recorded middle price
 *     for the same type of home nearby, in any condition: the middle lot's
 *     guide was 58% of it on 13 Dec, because guides start low and these
 *     lots need work.
 *   - Every point comes with its reason in words; the page prints them.
 *   - A warning the lot page states (short lease, non-standard build,
 *     structural repairs, knotweed, coastal erosion) takes points off and
 *     is printed first. A low guide with a warning is cheap for a reason.
 *   - Land, commercial and garages are never ranked.
 *   - The same home listed at two sales is ONE home that failed twice,
 *     not two leads (`groupUnsoldHomes`). The houses give a relisted lot
 *     a new id each sale, so the store holds it as two rows.
 */

import {
  UNSOLD_CAUTIONS,
  UNSOLD_SIGNALS,
  UNSOLD_SIGNAL_LABELS,
  type UnsoldSignal,
} from './unsold-signals';

/** A lot at or above this is shown under "Worth a call". */
export const WORTH_A_CALL_SCORE = 9;

export type UnsoldHomeKind =
  | 'flat'
  | 'terraced'
  | 'semi'
  | 'detached'
  | 'house';

const NOT_A_HOME =
  /\bgarages?\b|\bparking\b|\bcar park\b|\bland\b|\bplot\b|\bsite\b|\bacres?\b|\bwoodland\b|\bcommercial\b|\bretail\b|\bshop\b|\boffice|\bhotel\b|\bwarehouse\b|\bindustrial\b|\bmixed use\b|\bblock of\b|\bportfolio\b|\bdevelopment\b|\bmarine\b|\bpublic house\b|\bchapel\b|\bbusiness centre\b|\bholiday\b|\bplanning for\b/i;

/**
 * What kind of home a lot is, else null when it is not a home. Reads the
 * advertised words as well as the stored type, because "2 Bed Town House"
 * and "Detached Bungalow" are stored as "other".
 */
export function unsoldHomeKind(
  propertyType: string,
  summary: string | null
): UnsoldHomeKind | null {
  const s = summary ?? '';
  if (
    propertyType === 'commercial' ||
    propertyType === 'land' ||
    NOT_A_HOME.test(s)
  ) {
    return null;
  }
  if (
    propertyType === 'flat' ||
    /\bflat\b|\bapartment\b|\bmaisonette\b|\bretirement\b/i.test(s)
  ) {
    return 'flat';
  }
  if (propertyType === 'semi_detached' || /\bsemi[-\s]?detached\b/i.test(s)) {
    return 'semi';
  }
  if (
    propertyType === 'terraced_house' ||
    /\bterraced?\b|\btown house\b/i.test(s)
  ) {
    return 'terraced';
  }
  if (propertyType === 'detached' || /\bdetached\b/i.test(s)) {
    return 'detached';
  }
  if (/\bhouse\b|\bbungalow\b|\bcottage\b|\bHMO\b|multiple occupa/i.test(s)) {
    return 'house';
  }
  return null;
}

/** One key per home: the address as letters and digits only. */
export function unsoldHomeKey(address: string): string {
  return address.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export interface UnsoldListingRow {
  id: string;
  sourceHouse: string;
  address: string;
  auctionDate: Date | null;
  firstSeenAt: Date;
  goneAt: Date | null;
  /** "Available at", else the guide's lower end. Null when none printed. */
  askPence: number | null;
}

export interface UnsoldHome {
  /** The listing to show: the newest one still on a list. */
  id: string;
  /** Every stored listing of this home, oldest sale first. */
  listingIds: string[];
  /** Distinct sales it is known to have failed at. At least 1. */
  failedSales: number;
  /** The ask at each of those listings, oldest first, nulls dropped. */
  askHistoryPence: number[];
  /** The most recent sale date known. */
  lastAuctionDate: Date | null;
}

function day(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Fold repeat listings of one home into one. Only homes with at least one
 * listing still on a list come back; a listing that has left the list
 * still counts towards "failed at N sales". Pure.
 */
export function groupUnsoldHomes(
  rows: readonly UnsoldListingRow[]
): UnsoldHome[] {
  const byHome = new Map<string, UnsoldListingRow[]>();
  for (const row of rows) {
    const key = `${row.sourceHouse}:${unsoldHomeKey(row.address)}`;
    const list = byHome.get(key);
    if (list) {
      list.push(row);
    } else {
      byHome.set(key, [row]);
    }
  }

  const homes: UnsoldHome[] = [];
  for (const list of byHome.values()) {
    const ordered = [...list].sort(
      (a, b) =>
        (a.auctionDate ?? a.firstSeenAt).getTime() -
        (b.auctionDate ?? b.firstSeenAt).getTime()
    );
    const open = ordered.filter((r) => r.goneAt === null);
    const shown = open.at(-1);
    if (!shown) {
      continue;
    }
    const sales = new Set(
      ordered.flatMap((r) => (r.auctionDate ? [day(r.auctionDate)] : []))
    );
    const dated = ordered.filter((r) => r.auctionDate !== null);
    homes.push({
      id: shown.id,
      listingIds: ordered.map((r) => r.id),
      failedSales: Math.max(1, sales.size),
      askHistoryPence: ordered.flatMap((r) =>
        r.askPence === null ? [] : [r.askPence]
      ),
      lastAuctionDate: dated.at(-1)?.auctionDate ?? null,
    });
  }
  return homes;
}

export interface UnsoldRankInput {
  propertyType: string;
  summary: string | null;
  tenure: string | null;
  signals: readonly UnsoldSignal[];
  /** The lot page no longer opens. */
  pageGone: boolean;
  failedSales: number;
  askHistoryPence: readonly number[];
  lastAuctionDate: Date | null;
  askPence: number | null;
  /** Recorded sales of the same type of home in the postcode sector. */
  local: { medianPence: number; count: number } | null;
  now: Date;
}

export interface UnsoldRank {
  /** False for land, commercial, garages: never ranked. */
  residential: boolean;
  score: number;
  /** Why it scored, in the order the points were given. */
  reasons: string[];
  /** What the lot page warns about. Shown before the reasons. */
  cautions: string[];
  worthACall: boolean;
}

const DAY_MS = 86_400_000;
/** Too few sales for a middle price to mean anything. */
const MIN_LOCAL_SALES = 5;
const MIN_LOCAL_SALES_STRONG = 10;
/** Under this share of the local middle price, ask why before counting it. */
const TOO_CHEAP_SHARE = 0.35;

/** Score one home. Pure: the clock comes in. */
export function rankUnsoldHome(input: UnsoldRankInput): UnsoldRank {
  const kind = unsoldHomeKind(input.propertyType, input.summary);
  if (kind === null) {
    return {
      residential: false,
      score: 0,
      reasons: [],
      cautions: [],
      worthACall: false,
    };
  }
  const has = (signal: UnsoldSignal) => input.signals.includes(signal);
  const reasons: string[] = [];
  const cautions: string[] = [];
  // Shown with the cautions, but they do not rule a home out.
  const notes: string[] = [];
  let score = 0;

  if (has('executors')) {
    score += 3;
    reasons.push('Executor sale');
  } else if (has('receivers')) {
    score += 3;
    reasons.push('Receiver sale');
  }
  if (has('vacant')) {
    score += 2;
    reasons.push('Vacant');
  }
  if (has('needs_work')) {
    score += 2;
    reasons.push('Needs work');
  }
  if (kind !== 'flat' && /^freehold/i.test(input.tenure ?? '')) {
    score += 2;
    reasons.push('Freehold house');
  }

  if (input.failedSales >= 2) {
    score += 3;
    reasons.push(`Failed at ${input.failedSales} sales`);
    const first = input.askHistoryPence[0];
    const last = input.askHistoryPence.at(-1);
    if (first !== undefined && last !== undefined && last < first) {
      score += 1;
      reasons.push('Guide cut between sales');
    }
  }

  if (input.lastAuctionDate) {
    const days = Math.floor(
      (input.now.getTime() - input.lastAuctionDate.getTime()) / DAY_MS
    );
    if (days >= 50) {
      score += 3;
      reasons.push(`${days} days unsold`);
    } else if (days >= 30) {
      score += 2;
      reasons.push(`${days} days unsold`);
    }
  }

  if (
    input.askPence !== null &&
    input.local &&
    input.local.count >= MIN_LOCAL_SALES &&
    input.local.medianPence > 0
  ) {
    const share = input.askPence / input.local.medianPence;
    const percent = Math.round(share * 100);
    if (share < TOO_CHEAP_SHARE) {
      // A guide this far under the area is more often a different kind of
      // home (a short lease, a studio, a wreck) than a bargain: no points,
      // and say so. A one-bed flat at 26% of its sector's flats was the case.
      notes.push(
        `Guide is ${percent}% of local sold prices: find out why before ringing`
      );
    } else if (share <= 0.5 && input.local.count >= MIN_LOCAL_SALES_STRONG) {
      score += 2;
      reasons.push(`Guide is ${percent}% of local sold prices`);
    } else if (share <= 0.65) {
      score += 1;
      reasons.push(`Guide is ${percent}% of local sold prices`);
    }
  }

  for (const signal of UNSOLD_CAUTIONS) {
    if (has(signal)) {
      // Non-standard build narrows the buyers; the rest change the price.
      score -= signal === 'cash_only' ? 1 : 3;
      cautions.push(UNSOLD_SIGNAL_LABELS[signal]);
    }
  }
  if (input.pageGone) {
    score -= 5;
    cautions.push('The lot page has been taken down');
  }

  const blocked =
    input.pageGone ||
    cautions.some((caution) => caution !== UNSOLD_SIGNAL_LABELS.cash_only);
  return {
    residential: true,
    score,
    reasons,
    cautions: [...cautions, ...notes],
    worthACall: score >= WORTH_A_CALL_SCORE && !blocked,
  };
}

/** A stored unsold listing, as far as ranking needs it. */
export interface RankableUnsoldLot {
  id: string;
  sourceHouse: string;
  address: string;
  propertyType: string;
  summary: string | null;
  guidePriceMinPence: number | null;
  availablePricePence: number | null;
  auctionDate: Date | null;
  firstSeenAt: Date;
  goneAt: Date | null;
}

/** What the lot-detail job stored, as far as ranking needs it. */
export interface RankableUnsoldDetail {
  lotId: string;
  tenure: string | null;
  signals: readonly string[];
  pageGone: boolean;
  /** LocalSalesEvidence as stored (Json): only medianPence and count are read. */
  localSales: unknown;
}

export interface RankedUnsoldHome {
  home: UnsoldHome;
  rank: UnsoldRank;
  /** The home's newest sale date, else the shown listing's own. */
  lastAuctionDate: Date | null;
  signals: UnsoldSignal[];
}

/** "Available at", else the guide's lower end. */
export function unsoldAskPence(lot: RankableUnsoldLot): number | null {
  return lot.availablePricePence ?? lot.guidePriceMinPence;
}

/**
 * Rank every home on the stored unsold lists: one entry per home still on
 * a list, keyed by the id of the listing that is shown for it.
 *
 * One function for the /auctions page and the photo-reading job, so both
 * agree on which homes are "Worth a call".
 */
export function rankStoredUnsoldHomes(input: {
  lots: readonly RankableUnsoldLot[];
  details: readonly RankableUnsoldDetail[];
  now: Date;
}): Map<string, RankedUnsoldHome> {
  const detailByLot = new Map(input.details.map((d) => [d.lotId, d]));
  const lotById = new Map(input.lots.map((l) => [l.id, l]));
  const homes = groupUnsoldHomes(
    input.lots.map((l) => ({
      id: l.id,
      sourceHouse: l.sourceHouse,
      address: l.address,
      auctionDate: l.auctionDate,
      firstSeenAt: l.firstSeenAt,
      goneAt: l.goneAt,
      askPence: unsoldAskPence(l),
    }))
  );
  const ranked = new Map<string, RankedUnsoldHome>();
  for (const home of homes) {
    const lot = lotById.get(home.id);
    if (!lot) {
      continue;
    }
    const detail = detailByLot.get(home.id);
    const signals = (detail?.signals ?? []).filter((s): s is UnsoldSignal =>
      (UNSOLD_SIGNALS as readonly string[]).includes(s)
    );
    const stored = (detail?.localSales ?? null) as {
      medianPence?: unknown;
      count?: unknown;
    } | null;
    const local =
      stored &&
      typeof stored.medianPence === 'number' &&
      typeof stored.count === 'number'
        ? { medianPence: stored.medianPence, count: stored.count }
        : null;
    const lastAuctionDate = home.lastAuctionDate ?? lot.auctionDate;
    const rank = rankUnsoldHome({
      propertyType: lot.propertyType,
      summary: lot.summary,
      tenure: detail?.tenure ?? null,
      signals,
      pageGone: detail?.pageGone ?? false,
      failedSales: home.failedSales,
      askHistoryPence: home.askHistoryPence,
      lastAuctionDate,
      askPence: unsoldAskPence(lot),
      local,
      now: input.now,
    });
    ranked.set(home.id, { home, rank, lastAuctionDate, signals });
  }
  return ranked;
}
