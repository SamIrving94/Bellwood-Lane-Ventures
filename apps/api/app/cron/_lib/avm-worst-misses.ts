/**
 * The worst-misses read: where did the AVM miss worst, and what do those
 * sales have in common?
 *
 * Pure: no database, no network, no model. The monthly avm-backtest cron
 * feeds it the matched cohort; the model read that sits on top lives in
 * `avm-worst-misses-read.ts`.
 *
 * The split is deliberate, and it is the whole design:
 *
 *   - CODE counts. Which sales are the worst misses, how many of them share
 *     a feature, and how that compares with every matched sale.
 *   - The MODEL only points. It names a combination of features worth
 *     counting ("flats with no verified size") and writes the words. Every
 *     figure shown next to its words is counted here, by `countWhere`, and a
 *     combination that does not hold up when counted is dropped.
 *
 * Nothing in this file, or built on it, changes the AVM. Founder decision
 * (Sep 2026): a method change is judged on the hold-out first
 * (`scripts/avm-holdout.mts`). This read says where to look; it is not a
 * finding and it is not a fix.
 *
 * Privacy: a miss carries its snapshot id (so the dashboard can show the
 * house to the founder) but its `features` are labels and bands only. No
 * address, no full postcode, no price. `features` is what a model sees.
 */

import {
  MIN_SAMPLE_FOR_HEADLINE,
  type MatchedRow,
  priceBand,
} from './avm-backtest';

/** A matched appraisal with the extra columns this read segments on. */
export interface MissRow extends MatchedRow {
  snapshotId: string;
  postcode: string;
  comparableCount: number | null;
  appraisedAt: Date;
  soldDate: Date | null;
}

/**
 * The features a pattern may be built from. A fixed list: the model's
 * schema is this enum, so it cannot point at anything else.
 */
export const MISS_FEATURES = [
  'direction',
  'confidence',
  'compsPath',
  'compCount',
  'floorAreaSource',
  'propertyType',
  'priceBand',
  'source',
  'engineVersion',
  'area',
  'monthsToSale',
] as const;
export type MissFeature = (typeof MISS_FEATURES)[number];
export type MissFeatures = Record<MissFeature, string>;

export interface Condition {
  feature: MissFeature;
  value: string;
}

export interface WorstMiss {
  /** `M1` is the worst. The model cites misses by this label. */
  ref: string;
  snapshotId: string;
  /** Unsigned error against the sale price, as a fraction (0.31 = 31%). */
  absErr: number;
  /** Signed: positive means the AVM said more than the home sold for. */
  signedErr: number;
  features: MissFeatures;
}

export interface PatternCount {
  where: Condition[];
  /** How many of the worst misses fit. */
  inWorst: number;
  /** How many of ALL matched sales fit. */
  inAll: number;
  shareWorst: number;
  shareAll: number;
  /** shareWorst / shareAll. 2 means twice as common among the worst. */
  lift: number;
  /** The worst misses that fit, by ref. */
  refs: string[];
}

export type WorstMissesFacts =
  | { enough: false; n: number; need: number }
  | {
      enough: true;
      n: number;
      worstN: number;
      /** The smallest error that still made the worst list. */
      thresholdAbsErr: number;
      medianAbsErrWorst: number;
      overCount: number;
      underCount: number;
      misses: WorstMiss[];
      /** Single-feature patterns, strongest first. */
      patterns: PatternCount[];
    };

/** The worst tenth of the cohort, never fewer than 10 or more than 40. */
export const WORST_SHARE = 0.1;
export const WORST_MIN = 10;
export const WORST_MAX = 40;
/** A pattern needs this many of the worst misses behind it. */
export const MIN_PATTERN_MISSES = 3;
/** ...and to be this much more common among them than in the cohort. */
export const MIN_PATTERN_LIFT = 1.5;
const MAX_PATTERNS = 8;

const LEADING_LETTERS = /^[A-Za-z]{1,2}/;

/** Letters at the front of a postcode: SW16 4AB -> SW. Not a location. */
export function postcodeArea(postcode: string): string {
  const m = LEADING_LETTERS.exec(postcode.trim());
  return m ? m[0].toUpperCase() : 'unknown';
}

export function compCountBand(count: number | null): string {
  if (count == null) {
    return 'unknown';
  }
  if (count === 0) {
    return 'none';
  }
  if (count <= 3) {
    return '1_to_3';
  }
  if (count <= 7) {
    return '4_to_7';
  }
  return '8_plus';
}

/** Whole months from the appraisal to the sale, in bands. */
export function monthsToSaleBand(
  appraisedAt: Date,
  soldDate: Date | null
): string {
  if (!soldDate) {
    return 'unknown';
  }
  const months =
    (soldDate.getTime() - appraisedAt.getTime()) / (30.44 * 24 * 3_600_000);
  if (months < 3) {
    return 'under_3';
  }
  if (months < 6) {
    return '3_to_6';
  }
  if (months < 12) {
    return '6_to_12';
  }
  return '12_plus';
}

const signedErrOf = (r: MatchedRow): number =>
  (r.pointEstimatePence - r.soldPricePence) / r.soldPricePence;

export function featuresOf(r: MissRow): MissFeatures {
  return {
    direction: signedErrOf(r) >= 0 ? 'over' : 'under',
    confidence: r.confidenceLevel ?? 'unknown',
    compsPath: r.csaSource ?? 'unknown',
    compCount: compCountBand(r.comparableCount),
    floorAreaSource: r.floorAreaSource,
    propertyType: r.propertyType || 'unknown',
    priceBand: priceBand(r.soldPricePence),
    source: r.source,
    engineVersion: r.engineVersion ?? 'unknown',
    area: postcodeArea(r.postcode),
    monthsToSale: monthsToSaleBand(r.appraisedAt, r.soldDate),
  };
}

const fits = (f: MissFeatures, where: Condition[]): boolean =>
  where.every((c) => f[c.feature] === c.value);

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/**
 * Count one combination against the worst misses and the whole cohort.
 * This is the only place a pattern's numbers come from, whoever proposed it.
 */
export function countWhere(
  where: Condition[],
  misses: WorstMiss[],
  allFeatures: MissFeatures[]
): PatternCount {
  const hit = misses.filter((m) => fits(m.features, where));
  const inAll = allFeatures.filter((f) => fits(f, where)).length;
  const shareWorst = misses.length > 0 ? hit.length / misses.length : 0;
  const shareAll = allFeatures.length > 0 ? inAll / allFeatures.length : 0;
  return {
    where,
    inWorst: hit.length,
    inAll,
    shareWorst,
    shareAll,
    lift: shareAll > 0 ? shareWorst / shareAll : 0,
    refs: hit.map((m) => m.ref),
  };
}

/** Does a counted combination clear the bar to be called a pattern? */
export const holdsUp = (p: PatternCount): boolean =>
  p.inWorst >= MIN_PATTERN_MISSES && p.lift >= MIN_PATTERN_LIFT;

/**
 * Pick the worst misses and count what they share.
 *
 * A sale whose recorded price is zero or negative cannot be scored and is
 * left out, as `computeBacktest` leaves it out.
 */
export function computeWorstMisses(rows: MissRow[]): {
  facts: WorstMissesFacts;
  /** Every scored sale's features, for counting a proposed combination. */
  allFeatures: MissFeatures[];
} {
  const scored = rows.filter((r) => r.soldPricePence > 0);
  const allFeatures = scored.map(featuresOf);
  if (scored.length < MIN_SAMPLE_FOR_HEADLINE) {
    return {
      facts: {
        enough: false,
        n: scored.length,
        need: MIN_SAMPLE_FOR_HEADLINE,
      },
      allFeatures,
    };
  }

  const worstN = Math.min(
    WORST_MAX,
    Math.max(WORST_MIN, Math.ceil(scored.length * WORST_SHARE))
  );
  const ranked = scored
    .map((r, i) => ({ r, f: allFeatures[i], signed: signedErrOf(r) }))
    // Worst first; the snapshot id breaks ties so a re-run gives the same list.
    .sort(
      (a, b) =>
        Math.abs(b.signed) - Math.abs(a.signed) ||
        a.r.snapshotId.localeCompare(b.r.snapshotId)
    )
    .slice(0, worstN);

  const misses: WorstMiss[] = ranked.map((x, i) => ({
    ref: `M${i + 1}`,
    snapshotId: x.r.snapshotId,
    absErr: Math.abs(x.signed),
    signedErr: x.signed,
    features: x.f,
  }));

  const seen = new Set<string>();
  const patterns: PatternCount[] = [];
  for (const m of misses) {
    for (const feature of MISS_FEATURES) {
      const value = m.features[feature];
      const key = `${feature}=${value}`;
      // "unknown" is a gap in the record, not a kind of home.
      if (seen.has(key) || value === 'unknown') {
        continue;
      }
      seen.add(key);
      const counted = countWhere([{ feature, value }], misses, allFeatures);
      if (holdsUp(counted)) {
        patterns.push(counted);
      }
    }
  }
  patterns.sort((a, b) => b.lift - a.lift || b.inWorst - a.inWorst);

  return {
    facts: {
      enough: true,
      n: scored.length,
      worstN,
      thresholdAbsErr: misses.at(-1)?.absErr ?? 0,
      medianAbsErrWorst: median(misses.map((m) => m.absErr)),
      overCount: misses.filter((m) => m.signedErr >= 0).length,
      underCount: misses.filter((m) => m.signedErr < 0).length,
      misses,
      patterns: patterns.slice(0, MAX_PATTERNS),
    },
    allFeatures,
  };
}

// ── The model's proposals, checked ──────────────────────────────────────

/** What the model returns for one pattern. Words and pointers, no counts. */
export interface ProposedNote {
  title: string;
  reading: string;
  test: string;
  where: Condition[];
  refs: string[];
}

export interface VerifiedNote {
  title: string;
  reading: string;
  /** An idea to try on the hold-out. Never a finding. */
  test: string;
  count: PatternCount;
}

export type DropReason =
  | 'no_conditions'
  | 'cites_unknown_miss'
  | 'cited_miss_does_not_fit'
  | 'does_not_hold_up'
  | 'states_a_figure'
  | 'duplicate';

const MAX_CONDITIONS = 3;
const MAX_NOTES = 4;
/** A digit in the model's own words is a figure nobody counted. */
const HAS_FIGURE = /\d/;

/**
 * Keep a proposed pattern only if it survives being counted.
 *
 * Dropped when: it cites a miss that is not on the list; a miss it cites
 * does not fit the combination it names (the model misread the table, so
 * its reading of it is not trusted); the combination covers fewer than
 * `MIN_PATTERN_MISSES` of the worst or is no more common among them than
 * in the cohort; or its title or reading states a figure. The counts shown
 * are ours, so a number in the model's words would be one nobody checked.
 */
export function verifyNotes(
  proposed: ProposedNote[],
  misses: WorstMiss[],
  allFeatures: MissFeatures[]
): { notes: VerifiedNote[]; dropped: DropReason[] } {
  const byRef = new Map(misses.map((m) => [m.ref, m]));
  const notes: VerifiedNote[] = [];
  const dropped: DropReason[] = [];
  const seen = new Set<string>();

  for (const p of proposed) {
    const where = p.where.slice(0, MAX_CONDITIONS);
    if (where.length === 0) {
      dropped.push('no_conditions');
      continue;
    }
    const cited = p.refs.map((ref) => byRef.get(ref));
    if (cited.some((m) => m === undefined)) {
      dropped.push('cites_unknown_miss');
      continue;
    }
    if (cited.some((m) => m && !fits(m.features, where))) {
      dropped.push('cited_miss_does_not_fit');
      continue;
    }
    if (HAS_FIGURE.test(p.title) || HAS_FIGURE.test(p.reading)) {
      dropped.push('states_a_figure');
      continue;
    }
    const key = where
      .map((c) => `${c.feature}=${c.value}`)
      .sort()
      .join('&');
    if (seen.has(key)) {
      dropped.push('duplicate');
      continue;
    }
    const count = countWhere(where, misses, allFeatures);
    if (!holdsUp(count)) {
      dropped.push('does_not_hold_up');
      continue;
    }
    seen.add(key);
    notes.push({
      title: p.title.trim().slice(0, 120),
      reading: p.reading.trim().slice(0, 400),
      test: p.test.trim().slice(0, 300),
      count,
    });
  }
  return { notes: notes.slice(0, MAX_NOTES), dropped };
}

// ── Words for the founder card ──────────────────────────────────────────

const VALUE_WORDS: Partial<Record<MissFeature, Record<string, string>>> = {
  direction: { over: 'valued too high', under: 'valued too low' },
  compsPath: {
    distance: 'on radius comps',
    hmlr: 'on postcode comps',
    synthetic: 'with no comps',
  },
  compCount: {
    none: 'with no comps',
    '1_to_3': 'with 1 to 3 comps',
    '4_to_7': 'with 4 to 7 comps',
    '8_plus': 'with 8 or more comps',
  },
  floorAreaSource: {
    epc_uprn: 'sized from their own EPC',
    propertydata: 'sized by an address match',
    caller: 'sized by hand',
    none: 'with no verified size',
  },
  priceBand: {
    under_250k: 'sold under £250k',
    '250k_500k': 'sold for £250k to £500k',
    '500k_1m': 'sold for £500k to £1m',
    over_1m: 'sold over £1m',
  },
  monthsToSale: {
    under_3: 'sold within 3 months',
    '3_to_6': 'sold 3 to 6 months later',
    '6_to_12': 'sold 6 to 12 months later',
    '12_plus': 'sold a year or more later',
  },
};

const FEATURE_WORDS: Record<MissFeature, string> = {
  direction: 'direction',
  confidence: 'confidence',
  compsPath: 'comps path',
  compCount: 'comps used',
  floorAreaSource: 'floor area from',
  propertyType: 'type',
  priceBand: 'sale price',
  source: 'came from',
  engineVersion: 'engine',
  area: 'postcode area',
  monthsToSale: 'time to sale',
};

/** One condition in plain words: "with no verified size", "type: flat". */
export function conditionWords(c: Condition): string {
  return (
    VALUE_WORDS[c.feature]?.[c.value] ??
    `${FEATURE_WORDS[c.feature]}: ${c.value.replaceAll('_', ' ')}`
  );
}

/** One line for the monthly founder card, or null when there is none. */
export function worstMissesCardLine(facts: WorstMissesFacts): string | null {
  if (!facts.enough) {
    return null;
  }
  const top = facts.patterns[0];
  if (!top) {
    return `Worst misses: the ${facts.worstN} worst share no clear pattern yet.`;
  }
  const what = top.where.map(conditionWords).join(', ');
  return `Worst misses: ${top.inWorst} of the ${facts.worstN} worst fit "${what}". Across all matched sales it is ${Math.round(top.shareAll * 100)}%. A count, not a verdict.`;
}
