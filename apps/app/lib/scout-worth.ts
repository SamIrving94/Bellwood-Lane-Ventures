import { aboutPounds, pounds } from './money';
import { bag, number, sizeOf, text } from './scout-words';
import type { Tone } from './tone';
import { shortDay } from './uk-time';

/**
 * What a scouted home is worth, in the words its own page uses. It only reads
 * what the valuation saved and says it plainly: no figure is worked out or
 * moved here (the method is frozen, see CLAUDE.md). The honest range is for
 * the founders. Pure, and tested (__tests__/scout-worth.test.ts).
 */

export type Range = { low: number; high: number; words: string };

const spread = (low: number, high: number) =>
  `${aboutPounds(low)} to ${aboutPounds(high)}`;

export type HomeWorth =
  /** Nobody has asked yet. */
  | { kind: 'never' }
  /** The engine looked, found no sale to stand on, and gave no figure. */
  | { kind: 'none'; why: string; tried: string[]; day: string | null }
  /** From before that rule: a figure off an area average. Never shown. */
  | { kind: 'groundless'; day: string | null }
  /** Only PropertyData's own quick estimate. */
  | {
      kind: 'rough';
      figure: number;
      asking: number | null;
      range: Range | null;
    }
  | Valued;

export type Valued = {
  kind: 'valued';
  figure: number;
  asking: number | null;
  offer: number | null;
  /** How far under our figure each of them is, in percent. Minus is over. */
  askingUnder: number | null;
  offerUnder: number | null;
  range: Range | null;
  sure: string;
  verdict: { tone: Tone; title: string; words: string };
  /** What to look at before trusting it. */
  checks: string[];
  notes: string[];
  day: string | null;
};

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];

const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

const homes = (n: number) => count(n, 'home');

const dayOf = (v: unknown, now: Date): string | null => {
  const d = new Date(text(v) ?? '');
  return Number.isNaN(d.getTime()) ? null : shortDay(d, now);
};

const under = (figure: number, price: number | null): number | null =>
  price ? Math.round(((figure - price) / figure) * 100) : null;

const SURE: Record<string, string> = {
  high: 'We are quite sure of it',
  medium: 'We are fairly sure of it',
  low: 'We are not very sure of it',
};

// ─── The one-line answer ──────────────────────────────────────────────────

const STRONG_PERCENT = 15;
const SOME_PERCENT = 5;

function verdictFor(
  askingUnder: number | null,
  sure: boolean,
  sales: number,
  sharedHouse: boolean
): Valued['verdict'] {
  if (sharedHouse) {
    return {
      tone: 'warn',
      title: 'Value this one by hand',
      words:
        'It looks like a shared house with five bedrooms or more. Our figure is for family homes, so it comes out too low. Work from the rent of each room instead.',
    };
  }
  if (askingUnder === null) {
    return {
      tone: 'quiet',
      title: 'No asking price',
      words: 'There is nothing to hold our figure up against.',
    };
  }
  const gap = Math.abs(askingUnder);
  if (askingUnder >= STRONG_PERCENT) {
    return sure
      ? {
          tone: 'good',
          title: 'A strong one',
          words: `They ask ${gap}% less than we think it is worth, and ${homes(sales)} sold nearby back that up.`,
        }
      : {
          tone: 'warn',
          title: 'Promising, but check it',
          words: `They ask ${gap}% less than our figure, but the figure could be wrong. Look at the homes sold nearby first.`,
        };
  }
  if (askingUnder >= SOME_PERCENT) {
    return {
      tone: 'info',
      title: 'Worth a look',
      words: `They ask ${gap}% less than our figure. It comes down to its condition, and what they would take.`,
    };
  }
  if (askingUnder >= 0) {
    return {
      tone: 'quiet',
      title: 'Not much in it',
      words:
        gap === 0
          ? 'They ask what we think it is worth. It only works if they will take less.'
          : `They ask only ${gap}% less than our figure. It only works if they will take less.`,
    };
  }
  return sure
    ? {
        tone: 'bad',
        title: 'Too dear as it stands',
        words: `They ask ${gap}% more than we think it is worth, and ${homes(sales)} sold nearby back that up. The price would have to drop a lot.`,
      }
    : {
        // A thin figure can be the thing that is wrong, so it never rules a
        // home out on its own.
        tone: 'warn',
        title: 'Looks dear, but check it',
        words: `They ask ${gap}% more than our figure, but the figure could be wrong. Look at the homes sold nearby before you rule it out.`,
      };
}

// ─── What to look at first ────────────────────────────────────────────────

/** The engine's own warnings, with its trade words put plainly. */
const PLAIN: [RegExp, string][] = [
  [
    /^The valuation range is (\d+)% of the estimate, wider than our (\d+)% bound\.$/,
    'Our lowest and highest figures are $1% apart. More than $2% needs a second look.',
  ],
  [
    /^The valuation range could not be measured\.$/,
    'We could not tell how far out the figure might be.',
  ],
  [/\bmedian (£)/g, 'middle price $1'],
  [/the comp figure/g, 'our figure'],
  [/\bThe comps\b/g, 'The homes we compared it with'],
  [/\bthe comps\b/g, 'the homes we compared it with'],
  [/this home's EPC says/g, 'its energy certificate says'],
  [/ like-for-like/g, ' really the same kind of home'],
];

export const plainReason = (reason: string): string =>
  PLAIN.reduce((words, [from, to]) => words.replace(from, to), reason);

function checksFor(avm: Record<string, unknown>): string[] {
  const out: string[] = [];
  if (/^hmlr_ppd_sector/.test(text(avm.avmSources) ?? '')) {
    out.push(
      'Nothing like it sold within half a mile, so this uses sales from the wider area. Take it as a rough figure.'
    );
  }
  if (avm.secondCheckRequired === true) {
    const reasons = strings(avm.secondCheckReasons).map(plainReason);
    const apart = number(avm.intervalWidthRatio);
    if (reasons.length > 0) {
      out.push(...reasons);
    } else {
      out.push(
        apart === null
          ? 'We could not tell how far out the figure might be.'
          : `Our lowest and highest figures are ${Math.round(apart * 100)}% apart.`
      );
    }
  }
  const assumed = text(avm.assumedPropertyType);
  if (assumed) {
    out.push(
      `The listing did not say what kind of home it is, so we took it as ${assumed}. Check that first.`
    );
  }
  if (avm.requiresReview === true) {
    out.push('Our offer hit a limit. Look at it by hand before you use it.');
  }
  return out;
}

function notesFor(avm: Record<string, unknown>): string[] {
  const own = bag(avm.ownSaleBlend);
  const price = number(own.salePrice);
  const today = number(own.indexedPrice);
  const weight = number(own.weight);
  const others = number(own.compEstimate);
  const year = new Date(text(own.saleDate) ?? '').getFullYear();
  if (!price || !today || weight === null || Number.isNaN(year)) {
    return [];
  }
  // The engine keeps these in whole pounds.
  return [
    `It last sold for ${pounds(price * 100)} in ${year}. That is ${aboutPounds(today * 100)} at today's local prices, and it makes up ${Math.round(weight * 100)}% of our figure.${
      others ? ` Homes sold nearby alone say ${aboutPounds(others * 100)}.` : ''
    }`,
  ];
}

function rangeFor(avm: Record<string, unknown>): Range | null {
  const usual = bag(avm.typicalRange);
  const low = number(usual.low);
  const high = number(usual.high);
  if (low && high) {
    // The engine keeps this one in whole pounds.
    return {
      low: low * 100,
      high: high * 100,
      words: `8 in 10 homes like this sell for ${spread(low * 100, high * 100)}.`,
    };
  }
  const least = number(avm.lowPence);
  const most = number(avm.highPence);
  return least && most
    ? {
        low: least,
        high: most,
        words: `Our lowest and highest figures are ${spread(least, most)}.`,
      }
    : null;
}

// ─── All of it ────────────────────────────────────────────────────────────

const NO_FIGURE: Record<string, string> = {
  sources_unavailable:
    'The Land Registry was not answering, so nothing could be checked. Try again later.',
  no_sales:
    'No home of this kind has sold within half a mile, or in the wider area. Without a sale there is no figure, and no offer. Check the address and the kind of home, or value it by hand.',
};

const LOOKED: [RegExp, string][] = [
  [/^PropertyData sold-prices \(0\.5 mile\)$/, 'Homes sold within half a mile'],
  [/^Land Registry postcode/, 'Homes sold in this postcode'],
  [/^Land Registry sector \?/, 'Homes sold in the wider area'],
  [/^Land Registry sector ([A-Z0-9 ]+?)(?= \(|$)/, 'Homes sold in $1'],
  [/ \(unreachable\)$/, ' (the Land Registry was not answering)'],
];

/** Where the engine looked, said plainly. */
export const lookedAt = (tried: string): string =>
  LOOKED.reduce((words, [from, to]) => words.replace(from, to), tried);

export function readWorth(rawPayload: unknown, now = new Date()): HomeWorth {
  const raw = bag(rawPayload);
  const avm = bag(raw.avmFull);
  const asking = number(bag(raw.propertyData).pricePence);
  const day = dayOf(avm.fetchedAt, now);
  const figure = number(avm.pointEstimatePence);

  if (figure) {
    const sales = number(avm.comparableCount) ?? 0;
    if (sales === 0 || /synthetic/.test(text(avm.avmSources) ?? '')) {
      return { kind: 'groundless', day };
    }
    const sure = text(avm.confidenceLevel);
    const offer = number(avm.finalOfferPence);
    const askingUnder = under(figure, asking);
    return {
      kind: 'valued',
      figure,
      asking,
      offer,
      askingUnder,
      offerUnder: under(figure, offer),
      range: rangeFor(avm),
      sure: `${SURE[sure ?? ''] ?? 'It comes'}${SURE[sure ?? ''] ? ', from' : ' from'} ${homes(sales)} sold nearby.`,
      verdict: verdictFor(
        askingUnder,
        sure === 'high',
        sales,
        avm.hmoLikely === true
      ),
      checks: checksFor(avm),
      notes: notesFor(avm),
      day,
    };
  }

  const reason = text(avm.noValuationReason);
  if (reason) {
    return {
      kind: 'none',
      why: NO_FIGURE[reason] ?? NO_FIGURE.no_sales,
      tried: strings(avm.noValuationTried).map(lookedAt),
      day,
    };
  }

  const quick = bag(bag(raw.snapshot).avm);
  const estimate = number(quick.estimatePence);
  if (estimate) {
    const low = number(quick.lowPence);
    const high = number(quick.highPence);
    return {
      kind: 'rough',
      figure: estimate,
      asking,
      range:
        low && high
          ? { low, high, words: `They put it at ${spread(low, high)}.` }
          : null,
    };
  }
  return { kind: 'never' };
}

// ─── Homes sold nearby ────────────────────────────────────────────────────

export type Sold = {
  address: string;
  /** Where the sale can be looked up. */
  href: string | null;
  price: string;
  /** What that would be today, when it moved. */
  today: string | null;
  /** "Mar 2026, 0.3 miles away, £284 a sq ft". */
  about: string;
};

const saleMonth = (v: unknown): string | null => {
  const d = new Date(text(v) ?? '');
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
};

function lookUpSale(address: string | null, postcode: string | null) {
  if (postcode) {
    return `https://www.rightmove.co.uk/house-prices/${postcode.replace(/\s+/g, '')}.html`;
  }
  return address
    ? `https://www.google.com/search?q=${encodeURIComponent(`${address} sold price`)}`
    : null;
}

/** The sales our figure stands on. */
export function soldNearby(rawPayload: unknown): Sold[] {
  const all = bag(bag(rawPayload).avmFull).comparables;
  return (Array.isArray(all) ? all : []).map((v) => {
    const sale = bag(v);
    const address = text(sale.address);
    const postcode = text(sale.postcode);
    const price = number(sale.soldPricePence) ?? 0;
    const today = number(sale.adjustedPricePence);
    const far = number(sale.distanceMiles);
    const perSqft = number(sale.pricePerSqft);
    return {
      address: address ?? postcode ?? 'Address not given',
      href: lookUpSale(address, postcode),
      price: pounds(price),
      today: today && today !== price ? aboutPounds(today) : null,
      about: [
        saleMonth(sale.date),
        far === null ? null : `${far} miles away`,
        perSqft && `£${perSqft.toLocaleString('en-GB')} a sq ft`,
      ]
        .filter(Boolean)
        .join(', '),
    };
  });
}

/** Sales in the postcode that PropertyData listed, when we have no others. */
export function soldInPostcode(rawPayload: unknown): Sold[] {
  const all = bag(bag(bag(rawPayload).snapshot).sold).transactions;
  return (Array.isArray(all) ? all : []).map((v) => {
    const sale = bag(v);
    return {
      address: text(sale.address) ?? 'Address not given',
      href: null,
      price: pounds(number(sale.pricePence) ?? 0),
      today: null,
      about: [saleMonth(sale.date), text(sale.propertyType)]
        .filter(Boolean)
        .join(', '),
    };
  });
}

const BIG_GAP_PERCENT = 20;

/** The same home priced by its size, and how that sits with our figure. */
export function bySize(rawPayload: unknown): string[] {
  const avm = bag(bag(rawPayload).avmFull);
  const size = bag(avm.sqftEvidence);
  if (Object.keys(size).length === 0) {
    return [];
  }
  const perSqft = (n: number) => `£${n.toLocaleString('en-GB')} a sq ft`;
  const worth = number(size.sqftEstimatePence);
  const share = Math.round((number(size.weight) ?? 0) * 100);
  const nearby = number(size.poundsPerSqft);
  const known = number(size.matchedCount) ?? 0;
  const usual = number(size.benchmarkPerSqft);
  if (!worth) {
    return [
      sizeOf(rawPayload)
        ? 'Too few of the homes sold nearby have a known size, so we could not check the figure by size.'
        : 'We do not know its size, so we could not check the figure by size.',
    ];
  }
  const out = [
    size.source === 'matched_comps' && nearby
      ? `Homes nearby sold for about ${perSqft(nearby)} (${known} with a known size).`
      : usual
        ? `No sale nearby had a known size, so this uses the usual ${perSqft(usual)} for the area.`
        : null,
    `By size alone this one comes to ${aboutPounds(worth)}. That is ${share}% of how we got our figure.`,
  ].filter((x): x is string => x !== null);
  const near = number(size.nearMedianPerSqft);
  const far = number(size.farMedianPerSqft);
  if (near && far && near !== far) {
    out.push(
      `Within a quarter of a mile it was ${perSqft(near)}. A little further out it was ${perSqft(far)}.`
    );
  }
  const gap = number(size.sizeVsCompsPct);
  const percent = gap === null ? 0 : Math.round(gap * 100);
  if (Math.abs(percent) >= BIG_GAP_PERCENT) {
    out.push(
      `It is ${Math.abs(percent)}% ${percent > 0 ? 'bigger' : 'smaller'} than the homes we compared it with, so what they sold for can mislead.`
    );
  }
  return out;
}
