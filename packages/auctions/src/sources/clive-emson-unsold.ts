/**
 * Clive Emson — unsold lots still available.
 *
 * Source: https://www.cliveemson.co.uk/properties/unsold-lots-still-available/
 * (southern England: Kent, Sussex, Hampshire, the West Country, Essex,
 * London). 27 lots when this was written, 13 Dec 2026.
 *
 * Two pages per lot:
 *
 *   1. The list prints the lot, a title, the TOWN and the price it can be
 *      bought at now, but no street address:
 *
 *        <div class="lotlist" data-auc="269" data-lot="78"
 *             data-ceastatus="Available">
 *          <h3 class="LotHeading">VACANT FOUR STOREY …</h3>
 *          <p class="LotLocation">Ryde - Isle of Wight</p>
 *          <div class="statusBox status_available">AVAILABLE AT £145,000
 *
 *   2. The lot page prints the full address and the sale date:
 *
 *        <div class="lotDetailsHeader">
 *          <h1>… <em>Auction Date:<br>5th November 2026</em></h1>
 *          <h2>73 & 74 Union Street, Ryde, Isle Of Wight, PO33 2LN</h2>
 *
 * The site's robots.txt asks for ten seconds between requests. We keep to
 * it, so lot pages are opened only for lots we have not stored yet, and
 * only a few per run. The rest wait for the next run: a day's delay beats
 * hammering a small firm's site.
 */

import 'server-only';
import { load } from 'cheerio';
import {
  type UnsoldFetchDeps,
  type UnsoldListing,
  type UnsoldLot,
  type UnsoldSourceResult,
  classifyUnsoldType,
  defaultSleep,
  fetchUnsoldHtml,
  postcodeAtEnd,
  tidy,
} from '../unsold-shared';
import { parseGuideText } from './auction-house';

export const CLIVE_EMSON_UNSOLD_URL =
  'https://www.cliveemson.co.uk/properties/unsold-lots-still-available/';
const ORIGIN = 'https://www.cliveemson.co.uk';
/** robots.txt: "Crawl-Delay: 10". */
const CRAWL_DELAY_MS = 10_000;
/** Lot pages opened per run. 8 × 10s keeps a run under two minutes. */
export const CLIVE_EMSON_MAX_DETAILS = 8;

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
const PRINTED_DATE = /(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\s+(\d{4})/i;

export interface CliveEmsonListRow extends UnsoldListing {
  auctionId: string;
  lotNumber: string;
  heading: string;
  /** "Ryde - Isle of Wight": a town, not an address. */
  location: string;
  lotUrl: string;
}

/** Read the list page. Only rows the house marks "Available". Pure. */
export function parseCliveEmsonUnsoldList(html: string): CliveEmsonListRow[] {
  const $ = load(html);
  const rows: CliveEmsonListRow[] = [];
  const seen = new Set<string>();
  // Each lot is printed twice (grid view and list view). `.lotlist` is the
  // list view, which carries the status as a data attribute.
  $('.lotlist[data-auc][data-lot]').each((_i, el) => {
    const row = $(el);
    if ((row.attr('data-ceastatus') ?? '').toLowerCase() !== 'available') {
      return;
    }
    const auctionId = tidy(row.attr('data-auc'));
    const lotNumber = tidy(row.attr('data-lot'));
    if (!(auctionId && lotNumber)) {
      return;
    }
    const ref = `${auctionId}/${lotNumber}`;
    if (seen.has(ref)) {
      return;
    }
    seen.add(ref);
    const price = parseGuideText(tidy(row.find('.statusBox strong').text()));
    rows.push({
      sourceLotRef: ref,
      availablePricePence: price.minPence,
      auctionId,
      lotNumber,
      heading: tidy(row.find('.LotHeading').text()),
      location: tidy(row.find('.LotLocation').text()).replace(/\s*-\s*/, ' - '),
      lotUrl: `${ORIGIN}/properties/${auctionId}/${lotNumber}/`,
    });
  });
  return rows;
}

export interface CliveEmsonLotPage {
  address: string;
  postcode: string;
  auctionDate: Date | null;
}

/**
 * Read a lot page's address and sale date. Null when the page prints no
 * address ending in a UK postcode: the lot then waits, it is not guessed.
 */
export function parseCliveEmsonLotPage(html: string): CliveEmsonLotPage | null {
  const $ = load(html);
  const header = $('.lotDetailsHeader').first();
  const address = tidy(header.find('h2').first().text());
  const postcode = postcodeAtEnd(address);
  if (!postcode) {
    return null;
  }
  return {
    address,
    postcode,
    auctionDate: parsePrintedDate(header.find('h1 em').first().text()),
  };
}

/** "5th November 2026" → that day at noon UTC, else null. */
export function parsePrintedDate(text: string): Date | null {
  const m = tidy(text).match(PRINTED_DATE);
  if (!m) {
    return null;
  }
  const month = MONTHS.indexOf(m[2].toLowerCase());
  const day = Number(m[1]);
  const year = Number(m[3]);
  if (month < 0 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month, day, 12));
  // Date.UTC rolls 31 November into December; refuse that, do not store it.
  return date.getUTCMonth() === month ? date : null;
}

export async function fetchCliveEmsonUnsold(
  input: {
    knownRefs?: ReadonlySet<string>;
    maxDetails?: number;
    deps?: UnsoldFetchDeps;
  } = {}
): Promise<UnsoldSourceResult> {
  const fetchHtml = input.deps?.fetchHtml ?? fetchUnsoldHtml;
  const sleep = input.deps?.sleep ?? defaultSleep;
  const known = input.knownRefs ?? new Set<string>();
  const maxDetails = input.maxDetails ?? CLIVE_EMSON_MAX_DETAILS;
  const base = { sourceHouse: 'clive_emson' as const };

  const html = await fetchHtml(CLIVE_EMSON_UNSOLD_URL);
  if (!html) {
    return {
      ...base,
      ok: false,
      listed: [],
      lots: [],
      waiting: 0,
      dropped: 0,
      note: 'clive_emson: list did not load',
    };
  }
  const rows = parseCliveEmsonUnsoldList(html);
  if (rows.length === 0) {
    return {
      ...base,
      ok: false,
      listed: [],
      lots: [],
      waiting: 0,
      dropped: 0,
      note: 'clive_emson: list loaded but 0 available lots read. The page layout may have changed',
    };
  }

  const fresh = rows.filter((r) => !known.has(r.sourceLotRef));
  const lots: UnsoldLot[] = [];
  let dropped = 0;
  let opened = 0;
  for (const row of fresh.slice(0, maxDetails)) {
    await sleep(CRAWL_DELAY_MS);
    opened++;
    const page = await fetchHtml(row.lotUrl);
    const detail = page ? parseCliveEmsonLotPage(page) : null;
    if (!detail) {
      dropped++;
      continue;
    }
    lots.push({
      sourceHouse: 'clive_emson',
      sourceLotRef: row.sourceLotRef,
      lotNumber: row.lotNumber,
      branch: row.location || null,
      address: detail.address,
      postcode: detail.postcode,
      propertyType: classifyUnsoldType(row.heading),
      summary: row.heading || null,
      guidePriceMinPence: null,
      guidePriceMaxPence: null,
      availablePricePence: row.availablePricePence,
      auctionDate: detail.auctionDate,
      lotUrl: row.lotUrl,
    });
  }

  const waiting = Math.max(0, fresh.length - opened);
  return {
    ...base,
    ok: true,
    listed: rows.map((r) => ({
      sourceLotRef: r.sourceLotRef,
      availablePricePence: r.availablePricePence,
    })),
    lots,
    waiting,
    dropped,
    note: `clive_emson: ${rows.length} listed, ${fresh.length} new, ${lots.length} read in full, ${waiting} waiting for a later run, ${dropped} dropped (no address)`,
  };
}
