/**
 * The "Worst misses" section of /appraisals/backtest, as plain data.
 *
 * The monthly avm-backtest cron stores `worstMisses` on its AgentEvent
 * (`apps/api/app/cron/_lib/avm-worst-misses.ts`): the worst tenth of the
 * matched sales, what they share (counted by code), and the model's read
 * (words by the model, every figure counted by code).
 *
 * The payload is JSON written by another app and older events do not carry
 * it, so nothing here trusts its shape: `parseWorstMisses` returns null for
 * anything it does not recognise, and the page says "after the next run".
 *
 * Pure: no database, no React. The page does the queries and the markup.
 */

export type Condition = { feature: string; value: string };

export type PatternCount = {
  where: Condition[];
  inWorst: number;
  inAll: number;
  shareWorst: number;
  shareAll: number;
  lift: number;
  refs: string[];
};

export type WorstMiss = {
  ref: string;
  snapshotId: string;
  absErr: number;
  signedErr: number;
  features: Record<string, string>;
};

export type ModelNote = {
  title: string;
  reading: string;
  test: string;
  count: PatternCount;
};

export type ReadStatus =
  | 'not_run'
  | 'too_few'
  | 'no_provider'
  | 'out_of_time'
  | 'failed'
  | 'done';

export type WorstMissesView =
  | { enough: false; n: number; need: number }
  | {
      enough: true;
      n: number;
      worstN: number;
      thresholdAbsErr: number;
      overCount: number;
      underCount: number;
      misses: WorstMiss[];
      patterns: PatternCount[];
      read: {
        status: ReadStatus;
        notes: ModelNote[];
        proposed: number;
        droppedCount: number;
      };
    };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

function parseCount(v: unknown): PatternCount | null {
  if (!isObj(v) || !Array.isArray(v.where)) {
    return null;
  }
  const where: Condition[] = [];
  for (const c of v.where) {
    const feature = isObj(c) ? str(c.feature) : null;
    const value = isObj(c) ? str(c.value) : null;
    if (feature === null || value === null) {
      return null;
    }
    where.push({ feature, value });
  }
  const inWorst = num(v.inWorst);
  const inAll = num(v.inAll);
  const shareWorst = num(v.shareWorst);
  const shareAll = num(v.shareAll);
  const lift = num(v.lift);
  if (
    where.length === 0 ||
    inWorst === null ||
    inAll === null ||
    shareWorst === null ||
    shareAll === null ||
    lift === null
  ) {
    return null;
  }
  return {
    where,
    inWorst,
    inAll,
    shareWorst,
    shareAll,
    lift,
    refs: Array.isArray(v.refs)
      ? v.refs.filter((r): r is string => typeof r === 'string')
      : [],
  };
}

function parseMiss(v: unknown): WorstMiss | null {
  if (!isObj(v) || !isObj(v.features)) {
    return null;
  }
  const ref = str(v.ref);
  const snapshotId = str(v.snapshotId);
  const absErr = num(v.absErr);
  const signedErr = num(v.signedErr);
  if (
    ref === null ||
    snapshotId === null ||
    absErr === null ||
    signedErr === null
  ) {
    return null;
  }
  const features: Record<string, string> = {};
  for (const [k, val] of Object.entries(v.features)) {
    if (typeof val === 'string') {
      features[k] = val;
    }
  }
  return { ref, snapshotId, absErr, signedErr, features };
}

function parseNote(v: unknown): ModelNote | null {
  if (!isObj(v)) {
    return null;
  }
  const title = str(v.title);
  const reading = str(v.reading);
  const count = parseCount(v.count);
  if (title === null || reading === null || count === null) {
    return null;
  }
  return { title, reading, test: str(v.test) ?? '', count };
}

const READ_STATUSES: ReadStatus[] = [
  'not_run',
  'too_few',
  'no_provider',
  'out_of_time',
  'failed',
  'done',
];

const keep = <T>(list: unknown, parse: (v: unknown) => T | null): T[] =>
  Array.isArray(list) ? list.map(parse).filter((x): x is T => x !== null) : [];

/** Null when the event carries no worst-misses block we can read. */
export function parseWorstMisses(raw: unknown): WorstMissesView | null {
  if (!isObj(raw) || !isObj(raw.facts)) {
    return null;
  }
  const f = raw.facts;
  const n = num(f.n);
  if (n === null) {
    return null;
  }
  if (f.enough !== true) {
    return { enough: false, n, need: num(f.need) ?? 30 };
  }
  const worstN = num(f.worstN);
  const thresholdAbsErr = num(f.thresholdAbsErr);
  if (worstN === null || thresholdAbsErr === null) {
    return null;
  }
  const read = isObj(raw.read) ? raw.read : {};
  const status = READ_STATUSES.find((s) => s === read.status) ?? 'not_run';
  return {
    enough: true,
    n,
    worstN,
    thresholdAbsErr,
    overCount: num(f.overCount) ?? 0,
    underCount: num(f.underCount) ?? 0,
    misses: keep(f.misses, parseMiss),
    patterns: keep(f.patterns, parseCount),
    read: {
      status,
      notes: status === 'done' ? keep(read.notes, parseNote) : [],
      proposed: num(read.proposed) ?? 0,
      droppedCount: Array.isArray(read.dropped) ? read.dropped.length : 0,
    },
  };
}

const VALUE_WORDS: Record<string, Record<string, string>> = {
  direction: { over: 'Valued too high', under: 'Valued too low' },
  compsPath: {
    distance: 'Radius comps',
    hmlr: 'Postcode comps',
    synthetic: 'No comps (fallback)',
  },
  compCount: {
    none: 'No comps',
    '1_to_3': '1 to 3 comps',
    '4_to_7': '4 to 7 comps',
    '8_plus': '8 or more comps',
  },
  floorAreaSource: {
    epc_uprn: 'Size from own EPC',
    propertydata: 'Size by address match',
    caller: 'Size typed in by hand',
    none: 'No verified size',
  },
  priceBand: {
    under_250k: 'Sold under £250k',
    '250k_500k': 'Sold for £250k to £500k',
    '500k_1m': 'Sold for £500k to £1m',
    over_1m: 'Sold over £1m',
  },
  monthsToSale: {
    under_3: 'Sold within 3 months',
    '3_to_6': 'Sold 3 to 6 months later',
    '6_to_12': 'Sold 6 to 12 months later',
    '12_plus': 'Sold a year or more later',
  },
  source: {
    scout_lead: 'Scout leads',
    deal: 'Deals',
    quote: 'Public quotes',
    batch: 'Batch uploads',
    backfill: 'Backfill',
  },
};

const FEATURE_WORDS: Record<string, string> = {
  confidence: 'Confidence',
  propertyType: 'Type',
  engineVersion: 'Engine',
  area: 'Postcode area',
};

/** One condition in plain words: "No verified size", "Type: flat". */
export function conditionLabel(c: Condition): string {
  const known = VALUE_WORDS[c.feature]?.[c.value];
  if (known) {
    return known;
  }
  const feature = FEATURE_WORDS[c.feature] ?? c.feature;
  return `${feature}: ${c.value.replaceAll('_', ' ')}`;
}

export const patternLabel = (where: Condition[]): string =>
  where.map(conditionLabel).join(' + ');

/** "3 of the 12 worst. 15% of all sales. 1.7 times as common." */
export function countLine(p: PatternCount, worstN: number): string {
  const all = `${Math.round(p.shareAll * 100)}% of all matched sales`;
  return `${p.inWorst} of the ${worstN} worst · ${all} · ${p.lift.toFixed(1)} times as common among the worst`;
}

/** What to say under "The model's read" when there are no notes to show. */
export function readMessage(view: WorstMissesView): string | null {
  if (!view.enough) {
    return null;
  }
  const { status, notes, proposed } = view.read;
  switch (status) {
    case 'done':
      if (notes.length > 0) {
        return null;
      }
      return proposed > 0
        ? `The model pointed at ${proposed} pattern${proposed === 1 ? '' : 's'}. None held up when counted, so none is shown.`
        : 'The model read the worst misses and saw nothing that stands out.';
    case 'no_provider':
      return 'No model is connected, so there is no read this month. The counts above do not need one.';
    case 'out_of_time':
      return 'The monthly check ran out of time before the model read. It will try again next month.';
    case 'failed':
      return 'The model read failed this month. The counts above are unaffected.';
    default:
      return 'The model has not read this month’s misses yet.';
  }
}
