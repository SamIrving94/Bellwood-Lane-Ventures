import { bag, number, text } from './scout-words';
import type { Tone } from './tone';
import { shortDay } from './uk-time';
import { calmAddress } from './words';

/**
 * One appraisal: the long look at a strong home that a model writes each
 * morning (apps/api/app/cron/deep-appraisal) and leaves as a to-do. This
 * reads what was stored and puts it in plain words. No figure is worked out
 * or moved here. Every part is read as if it might be missing, because older
 * ones were written to an older shape. Pure, and tested
 * (__tests__/appraisal.test.ts).
 */

export type Verdict = {
  word: string;
  tone: Tone;
  /** Best first on the list. */
  rank: number;
};

const VERDICTS: Record<string, Verdict> = {
  bid: { word: 'Go for it', tone: 'good', rank: 0 },
  bid_with_caveats: { word: 'Worth it, with care', tone: 'warn', rank: 1 },
  further_investigation: { word: 'Find out more', tone: 'info', rank: 2 },
  walk: { word: 'Leave it', tone: 'bad', rank: 3 },
};
const NO_VERDICT: Verdict = { word: 'No answer', tone: 'quiet', rank: 4 };

export type Sale = {
  address: string;
  pence: number;
  /** "12 Mar", or however it was written: "Mar 2025". */
  day: string | null;
  /** "£4,150 a square metre". */
  size: string | null;
  note: string | null;
  /** The one most like this home. */
  best: boolean;
};

export type Risk = {
  name: string;
  word: string;
  tone: Tone;
  /** It has to be settled before we bid. */
  stops: boolean;
  note: string | null;
};

export type Job = { words: string; must: boolean; by: string | null };

export type Bid = {
  /** Do not go over this. */
  most: number;
  aim: number | null;
  /** The chance of getting it at that price, in percent. */
  chance: number | null;
  /** What was taken off, and why. */
  off: { label: string; percent: number; why: string | null }[];
  allOff: number | null;
};

export type Appraisal = {
  address: string;
  postcode: string;
  /** "3 bed mid-terrace, freehold". */
  what: string | null;
  /** The scouted home it is about. Null for an auction lot. */
  homeId: string | null;
  listing: string | null;
  verdict: Verdict;
  headline: string | null;
  why: string | null;
  worth: number;
  range: { low: number; high: number } | null;
  /** The highest and lowest are too far apart to trust it alone. */
  shaky: boolean;
  how: string | null;
  bid: Bid | null;
  first: Job[];
  stop: string[];
  compared: Sale[];
  leftOut: Sale[];
  average: number | null;
  picked: string | null;
  risks: Risk[];
  good: string[];
  watch: string[];
  unchecked: string[];
  work: string[];
  facts: { label: string; value: string }[];
  ours: { figure: number; words: string; why: string | null } | null;
  sure: { word: string; within: number | null; surer: string[] } | null;
};

// ─── The model's words ────────────────────────────────────────────────────

/** Keeps the capital when the word it takes the place of began a sentence. */
const like = (instead: string) => (found: string) =>
  /^[A-Z](?![A-Z])/.test(found)
    ? instead.charAt(0).toUpperCase() + instead.slice(1)
    : instead;

/** What the trade calls it, and what we would say. The order matters. */
const PLAIN: [RegExp, string][] = [
  [/\b(?:the )?in-house AVM(?: figure| estimate)?\b/gi, 'our own valuation'],
  [/\b(?:the )?AVM(?: figure| estimate)?\b/g, 'our own valuation'],
  [/\bARV\b/g, 'value'],
  [/\b80% (?:CI|confidence interval)\b/gi, 'likely range'],
  [/\bcomparable evidence\b/gi, 'sales evidence'],
  [/\bcomparable (?:sales|properties|homes|houses|flats)\b/gi, 'sold homes'],
  [/\bcomparable (?:sale|property|home|house|flat)\b/gi, 'sold home'],
  [/\b(?:comparables|comps)\b/gi, 'sold homes'],
  [/\bcomp\b/gi, 'sold home'],
  [/\s+[—–]\s+/g, ', '],
];

export const plainWords = (words: string): string =>
  PLAIN.reduce((so, [from, to]) => so.replace(from, like(to)), words).trim();

const said = (v: unknown): string | null => {
  const words = text(v);
  return words ? plainWords(words) : null;
};

const lines = (v: unknown): string[] =>
  Array.isArray(v) ? v.flatMap((x) => said(x) ?? []) : [];

const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.map(bag) : [];

// ─── Its parts ────────────────────────────────────────────────────────────

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

/** A date if it is one, else the words as they came. */
const dayOf = (v: unknown, now: Date): string | null => {
  const words = text(v);
  if (!(words && ISO_DAY.test(words))) {
    return words;
  }
  const day = new Date(words);
  return Number.isNaN(day.getTime()) ? words : shortDay(day, now);
};

const BY = /^by\s+/i;

const byWhen = (v: unknown, now: Date): string | null => {
  const day = dayOf(v, now)
    ?.replace(BY, '')
    .replace(/\bEOD\b/, 'end of day');
  return day ? `By ${day}` : null;
};

const NUMBERS = new Intl.NumberFormat('en-GB');

const saleOf = (row: Record<string, unknown>, now: Date): Sale | null => {
  const pence = number(row.pricePence);
  const address = text(row.address);
  if (!(pence && address)) {
    return null;
  }
  const size = number(row.pricePerSqm);
  const left = row.excluded === true ? said(row.exclusionReason) : null;
  return {
    address: calmAddress(address),
    pence,
    day: dayOf(row.saleDate, now),
    size: size ? `£${NUMBERS.format(size)} a square metre` : null,
    note: left ?? said(row.notes),
    best: row.cleanestMatch === true,
  };
};

const RISKS: Record<string, string> = {
  coal_mining: 'Coal mining',
  radon: 'Radon gas',
  flood: 'Flooding',
  knotweed: 'Knotweed',
  noise: 'Noise',
  construction: 'How it was built',
};

const LEVELS: Record<string, { word: string; tone: Tone; at: number }> = {
  high: { word: 'High', tone: 'bad', at: 0 },
  'medium-high': { word: 'Quite high', tone: 'warn', at: 1 },
  medium: { word: 'Some', tone: 'warn', at: 2 },
  'medium-low': { word: 'Quite low', tone: 'good', at: 3 },
  low: { word: 'Low', tone: 'good', at: 4 },
};

/** What could stop us first, then the worst first. */
const risksOf = (v: unknown): Risk[] =>
  list(v)
    .flatMap((row) => {
      const name = RISKS[text(row.risk) ?? ''];
      const level = LEVELS[text(row.rating) ?? ''];
      return name && level
        ? [
            {
              name,
              word: level.word,
              tone: level.tone,
              stops: row.material === true,
              note: said(row.notes),
              at: level.at,
            },
          ]
        : [];
    })
    .sort((a, b) => Number(b.stops) - Number(a.stops) || a.at - b.at)
    .map(({ at: _, ...risk }) => risk);

const bidOf = (v: unknown): Bid | null => {
  const bid = bag(v);
  const most = number(bid.hardCapPence);
  return most
    ? {
        most,
        aim: number(bid.softTargetPence),
        chance: number(bid.probabilityOfWinningPercent),
        off: list(bid.discountStack).flatMap((row) => {
          const label = said(row.label);
          const percent = number(row.percent);
          return label && percent !== null
            ? [{ label, percent, why: said(row.reasoning) }]
            : [];
        }),
        allOff: number(bid.totalDeductionPercent),
      }
    : null;
};

const jobsOf = (v: unknown, now: Date): Job[] =>
  list(v)
    .flatMap((row) => {
      const words = said(row.action);
      return words
        ? [
            {
              words,
              must: row.blocking === true,
              by: byWhen(row.deadline, now),
            },
          ]
        : [];
    })
    .sort((a, b) => Number(b.must) - Number(a.must));

/** Beside our own figure: does the long look agree with it? */
const oursOf = (v: unknown): Appraisal['ours'] => {
  const check = bag(v);
  const figure = number(check.avmPointEstimatePence);
  if (!figure || check.verdict === 'no_avm') {
    return null;
  }
  const words =
    {
      agree: 'They agree.',
      avm_too_high: 'This one thinks ours is too high.',
      avm_too_low: 'This one thinks ours is too low.',
    }[text(check.verdict) ?? ''] ?? 'They were not compared.';
  return { figure, words, why: said(check.reasoning) };
};

const SURE: Record<string, string> = {
  high: 'Fairly sure',
  moderate: 'Some doubt',
  low: 'Not very sure',
};

const sureOf = (v: unknown): Appraisal['sure'] => {
  const sure = bag(v);
  const word = SURE[text(sure.level) ?? ''];
  return word
    ? {
        word,
        within: number(sure.estimatedErrorPercent),
        surer: lines(sure.drivers),
      }
    : null;
};

const factsOf = (home: Record<string, unknown>): Appraisal['facts'] => {
  const area = number(home.floorAreaSqm);
  const all: [string, string | null][] = [
    ['Size', area ? `${NUMBERS.format(area)} square metres` : null],
    ['Energy rating', text(home.epcRating)],
    ['Council tax band', text(home.councilTaxBand)],
  ];
  return all.flatMap(([label, value]) => (value ? [{ label, value }] : []));
};

/** Null when the job left nothing we can show. */
export function readAppraisal(
  metadata: unknown,
  now: Date = new Date()
): Appraisal | null {
  const meta = bag(metadata);
  const all = bag(meta.appraisal);
  const home = bag(all.property);
  const arv = bag(all.arv);
  const answer = bag(all.recommendation);
  const compared = bag(all.comparables);
  const state = bag(all.condition);
  const address = text(home.address);
  const worth = number(arv.pointEstimatePence);
  if (!(address && worth)) {
    return null;
  }
  const low = number(arv.ci80LowPence);
  const high = number(arv.ci80HighPence);
  const sales = list(compared.selected);
  const some = (left: boolean) =>
    sales
      .filter((row) => (row.excluded === true) === left)
      .flatMap((row) => saleOf(row, now) ?? []);
  return {
    address: calmAddress(address),
    postcode: text(home.postcode) ?? '',
    what: said(home.propertyTypeDescribed),
    homeId: meta.kind === 'lead' ? text(meta.entityId) : null,
    listing: text(meta.listingUrl),
    verdict: VERDICTS[text(answer.verdict) ?? ''] ?? NO_VERDICT,
    headline: said(answer.headline),
    why: said(answer.rationale),
    worth,
    range: low && high ? { low, high } : null,
    shaky: bag(meta.uncertainty).secondCheckRequired === true,
    how: said(arv.reasoning),
    bid: bidOf(all.bidCap),
    first: jobsOf(all.preAuctionActions, now),
    stop: lines(all.escalations),
    // The one most like it stands at the top.
    compared: some(false).sort((a, b) => Number(b.best) - Number(a.best)),
    leftOut: some(true),
    average: number(compared.postcodeAvgPence),
    picked: said(compared.methodology),
    risks: risksOf(all.environment),
    good: lines(state.greenFlags),
    watch: lines(state.amberFlags),
    unchecked: lines(state.unverified),
    work: lines(home.refurbishmentSignals),
    facts: factsOf(home),
    ours: oursOf(all.avmCrossCheck),
    sure: sureOf(all.confidence),
  };
}
