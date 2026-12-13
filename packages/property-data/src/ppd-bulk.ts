/**
 * HM Land Registry Price Paid Data — the yearly files, read in one pass.
 *
 * ## Why this exists
 *
 * The unsold-auction shortlist sets each lot's guide beside recorded sales
 * of the same kind of home nearby. That is 300 postcode sectors a morning.
 * The per-postcode feeds this package already has cannot carry it: on 6 to
 * 12 Dec 2026 the linked-data API answered 403 and the SPARQL endpoint 429
 * from our servers, for a handful of calls.
 *
 * The Land Registry also publishes the whole register as one CSV a year
 * (linked from GOV.UK, "Price Paid Data downloads"). One request per year,
 * no key, no rate limit. On 13 Dec 2026 the 2025 and 2026 files were 175 MB
 * and 93 MB, 1.5 million sales, and filtering them to 300 sectors took
 * seconds. This reads those files as a stream and keeps only the sectors
 * asked for; the file is never held in memory.
 *
 * ## Rules
 *
 *   - This is EVIDENCE FOR SORTING A LIST, never a valuation. A sector's
 *     middle price covers every home of that type in any condition and any
 *     size. `runAVM` does not use this file and must not start to: the
 *     AVM's method is frozen (CLAUDE.md), and an area average is exactly
 *     what it refuses to value from.
 *   - Only standard sales (category "A"). Category "B" holds repossessions,
 *     buy-to-lets and transfers to companies, which are not market prices.
 *   - A file that fails to load is reported, never papered over: the
 *     caller gets `filesFailed` and writes no evidence from a partial read
 *     of the current year alone.
 *   - The files are served over plain http only (an S3 website bucket; the
 *     https path answers 403). They are public open data and are used for
 *     display context, so a tampered copy could mislead a sort order but
 *     not move money. Do not reuse this reader for anything that prices.
 *
 * Contains HM Land Registry data © Crown copyright and database right.
 * Licensed under the Open Government Licence v3.0.
 */

import { postcodeSector } from './hmlr-sector';

/** The address GOV.UK links to. It redirects to the bucket's current host. */
const PPD_BULK_ORIGIN =
  'http://prod.publicdata.landregistry.gov.uk.s3-website-eu-west-1.amazonaws.com';
const FILE_TIMEOUT_MS = 120_000;
const COLUMNS = 16;

export function ppdBulkUrl(year: number): string {
  return `${PPD_BULK_ORIGIN}/pp-${year}.csv`;
}

/** D detached, S semi, T terraced, F flat or maisonette, O other. */
export type BulkPropertyType = 'D' | 'S' | 'T' | 'F' | 'O';

export interface BulkSale {
  pricePence: number;
  /** YYYY-MM-DD. */
  date: string;
  postcode: string;
  type: BulkPropertyType;
  newBuild: boolean;
  /** House number or name, flat number first when there is one. */
  address: string;
}

/**
 * One line of the file → a standard sale, else null. Every field in the
 * file is quoted and the separator is `","`, so the line is split on that
 * rather than run through a CSV parser 1.5 million times. A line that does
 * not split into exactly 16 fields is skipped, not guessed at.
 */
export function parsePpdBulkLine(line: string): BulkSale | null {
  const trimmed = line.trim();
  if (trimmed.length < 40) {
    return null;
  }
  const parts = trimmed.slice(1, -1).split('","');
  if (parts.length !== COLUMNS) {
    return null;
  }
  const [, price, date, postcode, type, newBuild, , paon, saon, street] = parts;
  // Category A = standard price paid. Column 15 (index 14).
  if (parts[14] !== 'A' || !postcode) {
    return null;
  }
  const pounds = Number(price);
  if (!(Number.isFinite(pounds) && pounds > 0)) {
    return null;
  }
  if (!/^[DSTFO]$/.test(type)) {
    return null;
  }
  return {
    pricePence: pounds * 100,
    date: date.slice(0, 10),
    postcode,
    type: type as BulkPropertyType,
    newBuild: newBuild === 'Y',
    address: [saon, paon, street].filter(Boolean).join(' '),
  };
}

export interface BulkSalesResult {
  /** Standard sales in the sectors asked for, keyed "SW16 3". */
  bySector: Map<string, BulkSale[]>;
  filesRead: number;
  /** Years whose file did not load. Their sales are missing. */
  failedYears: number[];
  /** Lines read across every file, kept or not. */
  linesRead: number;
  /** The newest sale date seen in any sector asked for. */
  newestDate: string | null;
}

/**
 * Read the yearly files and keep the sales in `sectors`. Never throws: a
 * year that fails is listed in `failedYears`.
 */
export async function readBulkSalesForSectors(input: {
  sectors: ReadonlySet<string>;
  years: readonly number[];
  fetchImpl?: typeof fetch;
}): Promise<BulkSalesResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const result: BulkSalesResult = {
    bySector: new Map(),
    filesRead: 0,
    failedYears: [],
    linesRead: 0,
    newestDate: null,
  };

  const keep = (line: string) => {
    result.linesRead++;
    const sale = parsePpdBulkLine(line);
    if (!sale) {
      return;
    }
    const sector = postcodeSector(sale.postcode);
    if (!(sector && input.sectors.has(sector))) {
      return;
    }
    const list = result.bySector.get(sector);
    if (list) {
      list.push(sale);
    } else {
      result.bySector.set(sector, [sale]);
    }
    if (result.newestDate === null || sale.date > result.newestDate) {
      result.newestDate = sale.date;
    }
  };

  for (const year of input.years) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FILE_TIMEOUT_MS);
    try {
      const res = await fetchImpl(ppdBulkUrl(year), {
        signal: controller.signal,
      });
      if (!(res.ok && res.body)) {
        console.warn(`[ppd-bulk] HTTP ${res.status} for ${year}`);
        result.failedYears.push(year);
        continue;
      }
      const decoder = new TextDecoder();
      const reader = res.body.getReader();
      let rest = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        const text = rest + decoder.decode(value, { stream: true });
        const lines = text.split('\n');
        rest = lines.pop() ?? '';
        for (const line of lines) {
          keep(line);
        }
      }
      if (rest.trim()) {
        keep(rest);
      }
      result.filesRead++;
    } catch (err) {
      console.warn(
        `[ppd-bulk] ${year} failed:`,
        err instanceof Error ? err.message : err
      );
      result.failedYears.push(year);
    } finally {
      clearTimeout(timer);
    }
  }
  return result;
}

// ───────────────────────────────────────────────────────────────────────────
// Local evidence for one home (pure)
// ───────────────────────────────────────────────────────────────────────────

/** The kinds of home the unsold shortlist ranks. */
export type LocalHomeKind = 'flat' | 'terraced' | 'semi' | 'detached' | 'house';

const TYPES_FOR_KIND: Record<LocalHomeKind, readonly BulkPropertyType[]> = {
  flat: ['F'],
  terraced: ['T'],
  semi: ['S'],
  detached: ['D'],
  // "House" with no more said: compare with every kind of house.
  house: ['T', 'S', 'D'],
};

export interface LocalSalesEvidence {
  kind: LocalHomeKind;
  sector: string;
  /** Standard sales of that kind in the sector, new builds left out. */
  count: number;
  /** The middle price. Null when there were no sales. */
  medianPence: number | null;
  /** A quarter of those sales were below this. Null under four sales. */
  lowerQuartilePence: number | null;
  /** The newest sales on the home's own postcode, any kind, up to six. */
  samePostcode: Array<{
    pricePence: number;
    date: string;
    type: BulkPropertyType;
    address: string;
  }>;
  /** The newest sale date in the files when this was worked out. */
  dataThrough: string | null;
}

const SAME_POSTCODE_MAX = 6;

function middle(sorted: readonly number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Recorded sales around one home. Null when the postcode is not a full UK
 * postcode. Pure.
 *
 * New builds are left out of the middle price: a developer's first sale is
 * priced differently from the resale homes an auction lot competes with.
 */
export function localSalesEvidence(
  home: { postcode: string; kind: LocalHomeKind },
  bulk: Pick<BulkSalesResult, 'bySector' | 'newestDate'>
): LocalSalesEvidence | null {
  const sector = postcodeSector(home.postcode);
  if (!sector) {
    return null;
  }
  const sales = bulk.bySector.get(sector) ?? [];
  const types = TYPES_FOR_KIND[home.kind];
  const prices = sales
    .filter((s) => types.includes(s.type) && !s.newBuild)
    .map((s) => s.pricePence)
    .sort((a, b) => a - b);

  const compact = home.postcode.toUpperCase().replace(/\s+/g, '');
  const samePostcode = sales
    .filter((s) => s.postcode.replace(/\s+/g, '') === compact)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, SAME_POSTCODE_MAX)
    .map((s) => ({
      pricePence: s.pricePence,
      date: s.date,
      type: s.type,
      address: s.address,
    }));

  return {
    kind: home.kind,
    sector,
    count: prices.length,
    medianPence: prices.length > 0 ? middle(prices) : null,
    lowerQuartilePence:
      prices.length >= 4 ? prices[Math.floor(prices.length / 4)] : null,
    samePostcode,
    dataThrough: bulk.newestDate,
  };
}
