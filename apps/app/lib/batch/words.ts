import { aboutPounds, pounds } from '../money';
import { houseWords } from '../scout-words';
import type { Tone } from '../tone';

/**
 * What one home on an uploaded list says, in plain words. Pure, tested
 * (batch-words.test.ts).
 */

const NEEDS = /^(needs|requires|in need)\b/;

/** "3 bed terraced house, poor condition". */
export const homeWords = (home: {
  bedrooms: number | null;
  mappedType: string | null;
  propertyType: string;
  condition: string | null;
}): string => {
  const type = home.mappedType ?? home.propertyType;
  const kind = [
    home.bedrooms ? `${home.bedrooms} bed` : null,
    type ? houseWords(type) : 'home',
  ]
    .filter(Boolean)
    .join(' ');
  const state = home.condition?.toLowerCase();
  if (!state) {
    return kind;
  }
  // "Needs modernisation" is already the whole of it.
  return `${kind}, ${state}${NEEDS.test(state) ? '' : ' condition'}`;
};

/** How far their price sits from what we think it is worth. */
export function gapWords(percent: number): { words: string; tone: Tone } {
  const size = Math.abs(Math.round(percent));
  if (size === 0) {
    return { words: 'Same price', tone: 'quiet' };
  }
  return percent > 0
    ? { words: `${size}% under`, tone: 'good' }
    : { words: `${size}% over`, tone: 'bad' };
}

const SURE: Record<string, string> = {
  high: 'Fairly sure',
  medium: 'Some doubt',
  low: 'Not very sure',
};

export type ListedHome = {
  occupancy: string | null;
  avmConfidence: string | null;
  comparableCount: number | null;
  benchmarkUsed: string | null;
  acceptableTradeOfferPence: number | null;
  priorTradeOfferPence: number | null;
  floodRisk: string | null;
  demandRating: string | null;
  grossYieldPct: number | null;
};

type Fact = { label: string; value: string; note?: string; warn?: boolean };

const soldHomes = (count: number | null) =>
  count === null
    ? undefined
    : `From ${count} sold home${count === 1 ? '' : 's'} nearby`;

/** Their price is not what it was on the list before. */
export const priceMoved = (home: ListedHome): boolean =>
  home.priorTradeOfferPence !== null &&
  home.acceptableTradeOfferPence !== null &&
  home.priorTradeOfferPence !== home.acceptableTradeOfferPence;

/** What opens under a home: the rest of what is known, nothing left blank. */
export function moreFacts(home: ListedHome): Fact[] {
  const facts: (Fact | null)[] = [
    home.avmConfidence
      ? {
          label: 'How sure',
          value: SURE[home.avmConfidence] ?? home.avmConfidence,
          note: soldHomes(home.comparableCount),
          warn: home.avmConfidence === 'low',
        }
      : null,
    priceMoved(home)
      ? {
          label: 'Price last time',
          value: pounds(home.priorTradeOfferPence ?? 0),
        }
      : null,
    home.benchmarkUsed === 'sign_off'
      ? { label: 'Which price', value: 'The sign-off price on the sheet' }
      : null,
    home.floodRisk
      ? {
          label: 'Flood risk',
          value: home.floodRisk,
          warn: /high|medium/i.test(home.floodRisk),
        }
      : null,
    home.demandRating ? { label: 'Buyers', value: home.demandRating } : null,
    home.grossYieldPct === null
      ? null
      : {
          label: 'Rent',
          value: `${home.grossYieldPct.toFixed(1)}% of the price a year`,
        },
    home.occupancy ? { label: 'Who lives there', value: home.occupancy } : null,
  ];
  return facts.filter((f) => f !== null);
}

/** "Worth about £245,000. Their price £181,000." */
export const worthWords = (worth: number, price: number | null): string =>
  price
    ? `${pounds(price)}, worth about ${aboutPounds(worth)}`
    : `Worth about ${aboutPounds(worth)}`;

const SECONDS_A_HOME = 20;

/** "about 7 minutes": the longest it should take, so it never runs late. */
export function timeToValue(homes: number): string {
  const minutes = Math.ceil((homes * SECONDS_A_HOME) / 60);
  if (minutes <= 1) {
    return 'under a minute';
  }
  const hours = Math.round(minutes / 60);
  return minutes < 90 ? `about ${minutes} minutes` : `about ${hours} hours`;
}

/** The database keeps what the job said; these are the ways it can go. */
const REASONS: [RegExp, string, boolean][] = [
  [
    /property type/i,
    'The sheet does not say what kind of home it is, in words the app knows.',
    false,
  ],
  [/no postcode/i, 'There is no postcode beside its address.', false],
  [
    /no same-type sold/i,
    'No homes like it have sold nearby, so there is nothing to go on.',
    false,
  ],
  [/unreachable/i, 'The Land Registry did not answer.', true],
];

/** Why one could not be valued, and whether trying it again could help. */
export function whyNot(error: string | null): { why: string; again: boolean } {
  const found = REASONS.find(([shape]) => shape.test(error ?? ''));
  return found
    ? { why: found[1], again: found[2] }
    : { why: 'Something went wrong with this one.', again: true };
}
