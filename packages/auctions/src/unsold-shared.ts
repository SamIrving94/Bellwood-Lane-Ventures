/**
 * Types and small helpers shared by the unsold-lot readers. Kept apart from
 * `unsold.ts` so the per-house files can import them without a cycle. The
 * why and the rules are in `unsold.ts`.
 */

import type { AuctionHouse, PropertyType } from './types';

/** Houses whose unsold list we read today. */
export const UNSOLD_HOUSES = ['auction_house_uk', 'clive_emson'] as const;
export type UnsoldHouse = (typeof UNSOLD_HOUSES)[number];

export const UNSOLD_USER_AGENT =
  'BellwoodAuctionScraper/1.0 (+https://wearekept.co.uk; respect robots.txt)';

/** One lot a house lists as unsold and still available, read in full. */
export interface UnsoldLot {
  sourceHouse: AuctionHouse;
  /** The house's own stable id for the lot (from its URL). */
  sourceLotRef: string;
  /** The lot number as printed, e.g. "12A". Null when the house shows "-". */
  lotNumber: string | null;
  /** The branch or team that holds the lot: who to ring. */
  branch: string | null;
  /** Address as advertised, postcode included. */
  address: string;
  /** UK postcode, uppercase, with the space. */
  postcode: string;
  propertyType: PropertyType;
  /** The advertised title / type words, e.g. "2 Bed Town House". */
  summary: string | null;
  guidePriceMinPence: number | null;
  guidePriceMaxPence: number | null;
  /** "Available at £x": the price the house says it can be bought for now. */
  availablePricePence: number | null;
  /** The sale it failed at. Null when the page does not print it. */
  auctionDate: Date | null;
  lotUrl: string;
}

/** A row on a house's list: enough to know the lot is still there. */
export interface UnsoldListing {
  sourceLotRef: string;
  /** Null when the list does not print one (Auction House UK). */
  availablePricePence: number | null;
}

export interface UnsoldSourceResult {
  sourceHouse: UnsoldHouse;
  /**
   * True only when the page loaded AND at least one lot was read from it.
   * False means "we do not know": nothing may be marked gone on the back
   * of it.
   */
  ok: boolean;
  /** Every lot on the house's list right now. */
  listed: UnsoldListing[];
  /** Lots read in full this run. */
  lots: UnsoldLot[];
  /** Listed, new to us, and not read in full yet (per-run page cap). */
  waiting: number;
  /** Listed rows dropped because the page gave no usable postcode. */
  dropped: number;
  /** One line for the log. */
  note: string;
}

export interface UnsoldFetchDeps {
  /** Returns the page HTML, or null on any failure. */
  fetchHtml?: (url: string) => Promise<string | null>;
  sleep?: (ms: number) => Promise<void>;
}

// ───────────────────────────────────────────────────────────────────────────
// Shared helpers
// ───────────────────────────────────────────────────────────────────────────

const FETCH_TIMEOUT_MS = 30_000;
const POSTCODE_AT_END = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\s*$/i;

export async function fetchUnsoldHtml(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': UNSOLD_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`[auctions/unsold] HTTP ${res.status} from ${url}`);
      return null;
    }
    return await res.text();
  } catch (err) {
    console.warn(
      `[auctions/unsold] fetch failed for ${url}:`,
      err instanceof Error ? err.message : err
    );
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * The UK postcode an address ENDS with, as "OUTWARD INWARD", else null.
 * End-anchored on purpose: both houses print the postcode last, and a
 * looser search would happily read a unit number as a postcode.
 */
export function postcodeAtEnd(address: string): string | null {
  const m = address.trim().toUpperCase().match(POSTCODE_AT_END);
  return m ? `${m[1]} ${m[2]}` : null;
}

export function tidy(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Property type from the advertised words. Says "other" rather than guess:
 * a "Block of Apartments" is not a flat, a "Public House" is not a house.
 */
export function classifyUnsoldType(text: string): PropertyType {
  const t = text.toLowerCase();
  if (/\bblock of\b|\bportfolio\b/.test(t)) {
    return 'other';
  }
  if (
    /\bcommercial\b|\bretail\b|\bshop\b|\boffice|\bhotel\b|\bwarehouse\b|\bindustrial\b|\bmixed use\b|\bpublic house\b/.test(
      t
    )
  ) {
    return 'commercial';
  }
  if (/\bland\b|\bplot\b|\bsite\b/.test(t)) {
    return 'land';
  }
  if (/\bflat\b|\bapartment\b|\bmaisonette\b|\bstudio\b/.test(t)) {
    return 'flat';
  }
  if (/\bsemi[-\s]?detached\b/.test(t)) {
    return 'semi_detached';
  }
  if (/\bterraced?\b/.test(t)) {
    return 'terraced_house';
  }
  if (/\bdetached\b/.test(t)) {
    return 'detached';
  }
  return 'other';
}
