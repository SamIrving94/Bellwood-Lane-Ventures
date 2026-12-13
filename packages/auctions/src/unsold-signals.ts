/**
 * What an unsold lot's own words say about it — read with code, no model.
 *
 * ## Why this exists
 *
 * The unsold list gives an address and a guide. That is not enough to
 * choose who to ring out of 400 lots. The lot page says the rest in plain,
 * repeated phrases: "By Order of the Executors", "Vacant", "in Need of
 * Refurbishment", "non-standard construction". On 13 Dec 2026 these were
 * read by hand-run script across all 418 Auction House UK lot pages and
 * the founder asked for the same reading every morning, in the app.
 *
 * ## Rules
 *
 *   - A signal is set only when the page SAYS it. No signal means "the
 *     page did not say", never "no".
 *   - The phrases are the auctioneers' own stock wording, checked against
 *     the 13 Dec pages. Two that looked right and were wrong are named in
 *     the patterns below ("Administration Charge" is a fee, not an
 *     administrator; "has been tenanted for many years and is now vacant"
 *     is not let).
 *   - Nothing here judges a price. See `unsold-rank.ts` for how signals
 *     are weighed, and `@repo/property-data` for recorded sales.
 */

export const UNSOLD_SIGNALS = [
  'executors',
  'receivers',
  'vacant',
  'needs_work',
  'let',
  'cash_only',
  'short_lease',
  'structural',
  'knotweed',
  'coastal_erosion',
  'hmo',
  'development',
] as const;
export type UnsoldSignal = (typeof UNSOLD_SIGNALS)[number];

/** Plain words for the dashboard. */
export const UNSOLD_SIGNAL_LABELS: Record<UnsoldSignal, string> = {
  executors: 'Executor sale',
  receivers: 'Receiver sale',
  vacant: 'Vacant',
  needs_work: 'Needs work',
  let: 'Let to a tenant',
  cash_only: 'Non-standard build or cash buyers',
  short_lease: 'Short lease',
  structural: 'Structural repairs',
  knotweed: 'Japanese knotweed',
  coastal_erosion: 'Coastal erosion warning',
  hmo: 'HMO',
  development: 'Planning or development angle',
};

/**
 * Signals that explain a low guide rather than recommend the lot. A lot
 * carrying one of these is shown with the warning first.
 */
export const UNSOLD_CAUTIONS: readonly UnsoldSignal[] = [
  'cash_only',
  'short_lease',
  'structural',
  'knotweed',
  'coastal_erosion',
];

const LET_PATTERN = new RegExp(
  [
    // The bare words "tenanted" and "investment" are not enough: a vacant
    // house is sold as "ideal for investment" too.
    '\\bcurrently (?:let|tenanted)\\b',
    '\\blet (?:on|at|to|producing)\\b',
    '\\bsitting tenant\\b',
    '\\bassured shorthold\\b',
    '\\bperiodic tenancy\\b',
    '\\bregulated tenan',
    '\\bsubject to (?:a |an )?(?:\\w+ )?tenanc',
    '\\bproducing\\b[^.]{0,40}£',
    '\\bresidential investment\\b',
  ].join('|'),
  'i'
);

const PATTERNS: Record<UnsoldSignal, RegExp> = {
  executors: /\b(executors?|probate|deceased)\b/i,
  // Not "administration": every page prints "Administration Charge".
  receivers:
    /\b(receivers?|mortgagees?|repossess\w*|administrators|liquidators?|trustee in bankruptcy)\b/i,
  vacant: /\bvacant\b|\bno onward chain\b|\bchain free\b/i,
  needs_work:
    /modernis|refurbish|renovat|\bin need of\b|requir(?:es|ing) (?:improvement|updating|repair|works)|\bupdating\b|\bfor repair\b|dilapidated|derelict|fire damage/i,
  let: LET_PATTERN,
  cash_only:
    /\bcash (?:buyers?|purchasers?)\b|unmortgageable|non[-\s]standard construction|non[-\s]traditional|single skin/i,
  short_lease:
    /\bshort lease\b|approximately\s+[1-7]\d\s+years?\s+unexpired|\b[1-7]\d\s+years?\s+(?:remaining|unexpired)\b/i,
  structural: /structural (?:repairs?|movement|issues?|defects?)|subsidence/i,
  knotweed: /knotweed/i,
  coastal_erosion: /coastal erosion/i,
  hmo: /\bHMO\b|multiple occupa/i,
  development:
    /planning (?:permission|consent)|development (?:potential|opportunity)|\bSTPP\b|subject to planning/i,
};

/** Every signal the text states, in a fixed order. Pure. */
export function readUnsoldSignals(
  text: string | null | undefined
): UnsoldSignal[] {
  const t = text ?? '';
  if (!t.trim()) {
    return [];
  }
  return UNSOLD_SIGNALS.filter((signal) => PATTERNS[signal].test(t));
}

const RENT_A_MONTH =
  /£\s?([\d,]+)(?:\.\d\d)?\s*(?:per calendar month|pcm|p\.c\.m\.?|per month|a month)/gi;
const RENT_A_YEAR =
  /£\s?([\d,]+)(?:\.\d\d)?\s*(?:per annum|p\.a\.?(?![a-z])|pa\b|a year|per year)/gi;
/** What the owner PAYS, not what the home earns: never a rent. */
const NOT_A_RENT =
  /(?:ground rent|service charge|rent ?charge|insurance|maintenance)[^£]{0,40}$/i;
/** Below this a "per annum" figure is a ground rent or a charge. */
const MIN_RENT_PENCE_A_YEAR = 120_000;

function firstRent(text: string, pattern: RegExp, timesAYear: number) {
  for (const match of text.matchAll(pattern)) {
    const before = text.slice(
      Math.max(0, (match.index ?? 0) - 60),
      match.index
    );
    if (NOT_A_RENT.test(before)) {
      continue;
    }
    const pounds = Number(match[1].replace(/,/g, ''));
    const pence = pounds * timesAYear * 100;
    if (Number.isFinite(pence) && pence >= MIN_RENT_PENCE_A_YEAR) {
      return pence;
    }
  }
  return null;
}

/**
 * The rent the page states, as pence a year, else null. A yearly figure is
 * taken as printed; a monthly one is multiplied by twelve. Never inferred
 * from a yield. A ground rent or service charge is what the owner pays, so
 * it is skipped (one flat's "Ground rent - £1.00 pa" was read as its rent).
 */
export function readRentPerYearPence(
  text: string | null | undefined
): number | null {
  const t = text ?? '';
  return firstRent(t, RENT_A_YEAR, 1) ?? firstRent(t, RENT_A_MONTH, 12);
}
