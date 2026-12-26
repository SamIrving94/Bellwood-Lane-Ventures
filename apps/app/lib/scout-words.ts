import { canonicalPropertyType } from '@repo/property-data/src/property-type';
import { cutShort } from './inbox-thread';
import { aboutPounds, pounds } from './money';
import { shortDay } from './uk-time';
import { calmAddress } from './words';

/**
 * A scouted home in plain words, for its card on Scout and for its own page.
 * The scout stores what it found as loose JSON (`rawPayload`), and older rows
 * lack the newer parts, so everything here is read as if it may be missing.
 * Pure, and tested (__tests__/scout-words.test.ts).
 */

export type Bag = Record<string, unknown>;

/** A part of the JSON, or an empty one. */
export const bag = (v: unknown): Bag =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Bag) : {};
export const text = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : null;
export const number = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];

export type Tone = 'good' | 'info' | 'warn' | 'quiet';

/** What the score comes to. "Weak" is the scorer's PASS: Pass is our button. */
export const VERDICTS: Record<string, { word: string; tone: Tone }> = {
  STRONG: { word: 'Strong', tone: 'good' },
  VIABLE: { word: 'Viable', tone: 'info' },
  THIN: { word: 'Thin', tone: 'warn' },
  PASS: { word: 'Weak', tone: 'quiet' },
  INSUFFICIENT_DATA: { word: 'Too little to go on', tone: 'quiet' },
};

/** Why PropertyData had it on a list, as something you would say. */
const LISTED: Record<string, string> = {
  'repossessed-properties': 'Repossessed',
  'quick-sale-properties': 'Wants a quick sale',
  'reduced-properties': 'Price cut',
  'slow-to-sell-properties': 'Slow to sell',
  'derelict-properties': 'Derelict',
  'unmodernised-properties': 'Needs updating',
  'back-on-market': 'Back on the market',
  'properties-with-no-chain': 'No chain',
  'cash-buyers-only-properties': 'Cash buyers only',
  'auction-properties': 'In an auction',
  'short-lease-properties': 'Short lease',
  'poor-epc-score': 'Costs a lot to heat',
};

export type ScoutedHome = {
  source: string;
  leadType: string;
  track: string;
  rawPayload: unknown;
};

const listedAs = (home: ScoutedHome): string | null =>
  text(bag(bag(home.rawPayload).propertyData).listingType) ??
  (home.source.startsWith('propertydata_')
    ? home.source.replace('propertydata_', '')
    : null);

/** "repossessed-properties" is "Repossessed". One we do not know is tidied. */
const listedWords = (type: string) =>
  LISTED[type] ??
  type
    .replace(/-properties$/, '')
    .replace(/[-_]/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());

const OTHER_SOURCES: [start: string, words: string][] = [
  ['gazette_receivership', 'With a receiver'],
  ['gazette', 'Probate notice'],
  ['hmcts_probate', 'Probate record'],
  ['planning_', 'Planning application'],
  ['hmo_', 'Shared house register'],
  ['short_lease', 'Short lease'],
  ['companies_house_dissolved', 'Company has closed'],
  ['companies_house_insolvency', 'Company in trouble'],
  ['companies_house_charge', 'Company loan'],
  ['brownfield_register', 'Land for building'],
  ['whatsapp_intake', 'From WhatsApp'],
];

/** How we came across it, in two or three words. */
export function foundAs(home: ScoutedHome): string {
  const listed = listedAs(home);
  if (listed) {
    return listedWords(listed);
  }
  return (
    OTHER_SOURCES.find(([start]) => home.source.startsWith(start))?.[1] ??
    'Added by hand'
  );
}

const HOUSES: Record<string, string> = {
  detached: 'detached house',
  'semi-detached': 'semi-detached house',
  terraced: 'terraced house',
  flat: 'flat',
  bungalow: 'bungalow',
};

/** "end-of-terrace_house" is "end of terrace house". */
const houseWords = (type: string) =>
  HOUSES[canonicalPropertyType(type) ?? ''] ??
  type.replace(/[-_]/g, ' ').toLowerCase();

const SQFT_PER_SQM = 10.7639;
export const sqft = (sqm: number) => Math.round(sqm * SQFT_PER_SQM);

export type Size = {
  sqft: number;
  sqm: number | null;
  /** Where the size came from, best first: how far to trust it. */
  from: 'own' | 'typed' | 'matched' | 'listing' | 'unsure';
};

const MATCHED: Record<string, Size['from']> = {
  epc_uprn: 'own',
  caller: 'typed',
};

/** The floor area we would stand on, and what it rests on. */
export function sizeOf(rawPayload: unknown): Size | null {
  const raw = bag(rawPayload);
  const avm = bag(raw.avmFull);
  const known = number(avm.floorAreaSqm);
  const source = text(avm.floorAreaSource);
  if (known && source) {
    return {
      sqft: sqft(known),
      sqm: Math.round(known),
      from: MATCHED[source] ?? 'matched',
    };
  }
  const listed = number(bag(raw.propertyData).listingSqft);
  if (listed) {
    return { sqft: Math.round(listed), sqm: null, from: 'listing' };
  }
  const loose = number(bag(raw.propertyEpc).floorAreaSqm);
  return loose
    ? { sqft: sqft(loose), sqm: Math.round(loose), from: 'unsure' }
    : null;
}

/** "3 bed terraced house, 840 sq ft". Null when none of it is known. */
export function factsLine(rawPayload: unknown): string | null {
  const pd = bag(bag(rawPayload).propertyData);
  const beds = number(pd.bedrooms);
  const type = text(pd.propertyType);
  const size = sizeOf(rawPayload);
  const home = [
    beds ? `${beds} bed` : null,
    type ? houseWords(type) : beds ? 'home' : null,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    [
      home.replace(/^./, (c) => c.toUpperCase()),
      size ? `${size.sqft.toLocaleString('en-GB')} sq ft` : null,
    ]
      .filter(Boolean)
      .join(', ') || null
  );
}

const TIMES = ['', '', ' twice', ' three times', ' four times', ' five times'];

const LONG_ON_MARKET_DAYS = 60;
const YEAR_DAYS = 365;
/** A row of cuts, each sooner than the last (velocityScore in the scout). */
const FALLING_FAST = 0.5;

/** What the listing itself shows: price cuts, and how long it has sat. */
function listingReasons(raw: Bag, listed: string | null): string[] {
  const pd = bag(raw.propertyData);
  const out: string[] = [];
  const cut = number(pd.discountPercent) ?? 0;
  const cuts = number(pd.reductionCount) ?? 0;
  const days = number(pd.daysOnMarket) ?? 0;
  const unsold =
    days >= YEAR_DAYS
      ? 'Unsold for over a year'
      : days >= LONG_ON_MARKET_DAYS
        ? `Unsold for ${days} days`
        : null;
  if (listed) {
    const said =
      (listed === 'reduced-properties' && cut > 0) ||
      (listed === 'slow-to-sell-properties' && unsold);
    if (!said) {
      out.push(listedWords(listed));
    }
  }
  if (cut > 0) {
    out.push(
      `Price cut${TIMES[Math.min(cuts, TIMES.length - 1)] ?? ''}, ${Math.round(cut)}% in all`
    );
  }
  if ((number(pd.velocityScore) ?? 0) >= FALLING_FAST) {
    out.push('Price is falling fast');
  }
  if (unsold) {
    out.push(unsold);
  }
  return out;
}

const PROPOSAL_LENGTH = 90;

const PLANNING: Record<string, string> = {
  negative: 'Planning refused',
  positive: 'Planning granted',
};

/** What a public register says. */
function registerReasons(home: ScoutedHome, raw: Bag): string[] {
  const out: string[] = [];
  if (home.source.startsWith('planning_')) {
    const planning = bag(raw.planning);
    const how =
      PLANNING[text(planning.decisionRating) ?? ''] ?? 'Planning not decided';
    const proposal = text(planning.proposal);
    out.push(proposal ? `${how}: ${cutShort(proposal, PROPOSAL_LENGTH)}` : how);
  }
  const hmo = bag(raw.hmo);
  if (home.source.startsWith('hmo_')) {
    const ends = text(hmo.licenceExpiry);
    out.push(
      hmo.licenceExpiringSoon === true
        ? `Shared house, licence runs out ${ends ? `on ${ends}` : 'soon'}`
        : 'Licensed as a shared house'
    );
  }
  const closed = text(bag(raw.dissolvedCompany).companyName);
  if (closed) {
    out.push(`Its company has closed: ${closed}`);
  }
  const years = number(bag(raw.leaseSignal).remainingLeaseYears);
  if (years !== null) {
    out.push(`${years} years left on the lease`);
  }
  if (home.source === 'gazette') {
    const firm = text(raw.solicitorFirm);
    out.push(firm ? `Probate notice, with ${firm}` : 'Probate notice');
  }
  return out;
}

/** What makes it one for our own book, when the scout found that. */
function primeReasons(home: ScoutedHome, raw: Bag): string[] {
  const prime = bag(raw.primeOpportunity);
  const under = number(prime.discountToArea);
  const kind =
    home.track === 'block'
      ? 'Whole block'
      : home.track === 'prime'
        ? raw.cornerstone === true
          ? 'Prime, over £1.5m'
          : 'Prime area'
        : null;
  if (!kind) {
    return [];
  }
  return prime.isOpportunity === true && under
    ? [`${kind}, ${Math.round(under * 100)}% under its street`]
    : [kind];
}

/** Why it is worth a look, the strongest first, as short as each can be. */
export function whyLook(home: ScoutedHome): string[] {
  const raw = bag(home.rawPayload);
  const out = [
    ...primeReasons(home, raw),
    ...registerReasons(home, raw),
    ...listingReasons(raw, listedAs(home)),
  ];
  const ripe = bag(raw.modernisation);
  if (ripe.ripe === true && !out.includes(LISTED['unmodernised-properties'])) {
    out.push('Ready to be done up');
  }
  return out.length > 0 ? out : [foundAs(home)];
}

const RISKS: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^flood: high$/i, () => 'high flood risk'],
  [/^flood: medium$/i, () => 'some flood risk'],
  [/^EPC ([A-G])$/i, (m) => `energy rating ${m[1]?.toUpperCase()}`],
  [/^lease (\d+)y$/i, (m) => `${m[1]} years on the lease`],
];

/** "flood: high" as it would be said. One we do not know stays as it is. */
export function riskWords(flag: string): string {
  for (const [pattern, words] of RISKS) {
    const m = pattern.exec(flag.trim());
    if (m) {
      return words(m);
    }
  }
  return flag.trim();
}

/** What to check before getting keen, as part of a sentence. */
export const risksOf = (rawPayload: unknown): string[] =>
  strings(bag(rawPayload).riskFlags).map(riskWords);

export type Worth = {
  pence: number;
  /** How far under our figure they are asking, in percent. Minus is over. */
  under: number | null;
};

/**
 * What we think it is worth. Null unless sold homes stand behind the figure:
 * old rows were priced off an area average, and that is not a valuation
 * (CLAUDE.md, "The AVM never values without a sale").
 */
export function worthOf(rawPayload: unknown): Worth | null {
  const raw = bag(rawPayload);
  const avm = bag(raw.avmFull);
  const pence = number(avm.pointEstimatePence);
  const sales = number(avm.comparableCount) ?? 0;
  if (
    !pence ||
    sales === 0 ||
    avm.hmoLikely === true ||
    /synthetic/.test(text(avm.avmSources) ?? '')
  ) {
    return null;
  }
  const asking = number(bag(raw.propertyData).pricePence);
  return {
    pence,
    under: asking ? Math.round(((pence - asking) / pence) * 100) : null,
  };
}

/** Closer than this is "about what they ask": the figure is not that sharp. */
const SAME_PERCENT = 3;

/** "We say £289,000. They ask 16% less." */
export function worthLine({ pence, under }: Worth): string {
  const we = `We say ${aboutPounds(pence)}.`;
  if (under === null) {
    return we;
  }
  if (Math.abs(under) < SAME_PERCENT) {
    return `${we} They ask about the same.`;
  }
  return `${we} They ask ${Math.abs(under)}% ${under > 0 ? 'less' : 'more'}.`;
}

const PORTALS: Record<string, { title: string; at: (id: string) => string }> = {
  rightmove: {
    title: 'Rightmove',
    at: (id) => `https://www.rightmove.co.uk/properties/${id}`,
  },
  zoopla: {
    title: 'Zoopla',
    at: (id) => `https://www.zoopla.co.uk/for-sale/details/${id}`,
  },
  onthemarket: {
    title: 'OnTheMarket',
    at: (id) => `https://www.onthemarket.com/details/${id}/`,
  },
};

export type OutsideLink = { href: string; title: string };

/**
 * Where it is for sale. PropertyData hands out links that go through its own
 * site, so those are turned into the portal's own address. Null for one that
 * would only lead to PropertyData.
 */
export function listingLink(url: string | null): OutsideLink | null {
  if (!url || !/^https?:\/\//i.test(url)) {
    return null;
  }
  const through = /propertydata\.co\.uk\/outbound\/([a-z]+)\/([^/?#]+)/i.exec(
    url
  );
  if (through) {
    const portal = PORTALS[(through[1] ?? '').toLowerCase()];
    return portal
      ? { href: portal.at(through[2] ?? ''), title: portal.title }
      : null;
  }
  const portal = Object.keys(PORTALS).find((p) => url.includes(p));
  return { href: url, title: portal ? PORTALS[portal].title : 'the listing' };
}

/** The page that shows it to the world: the listing, or the council's. */
export function outsideLink(rawPayload: unknown): OutsideLink | null {
  const raw = bag(rawPayload);
  const listing = listingLink(text(bag(raw.propertyData).listingUrl));
  if (listing) {
    return listing;
  }
  const planning = text(bag(raw.planning).url);
  return planning && /^https?:\/\//i.test(planning)
    ? { href: planning, title: 'the council page' }
    : null;
}

/** The house number when we have it, and the street alone when we do not. */
export const homeAddress = (address: string, rawPayload: unknown): string => {
  const raw = bag(rawPayload);
  return calmAddress(
    text(bag(raw.propertyData).preciseAddress) ??
      text(bag(raw.avmFull).resolvedAddress) ??
      address
  );
};

/** "Was £280,000, cut 9 days ago." Null when the price never moved. */
export function priceStory(rawPayload: unknown): string | null {
  const pd = bag(bag(rawPayload).propertyData);
  const now = number(pd.pricePence);
  const first = number(pd.originalPricePence);
  if (!now || !first || first <= now) {
    return null;
  }
  const days = number(pd.daysSincePriceChange);
  const ago =
    days === null
      ? ''
      : days === 0
        ? ', cut today'
        : `, last cut ${days} ${days === 1 ? 'day' : 'days'} ago`;
  return `Was ${pounds(first)}${ago}.`;
}

/** A date the scout stored as text, or as it was written when it is not one. */
export function dayWords(value: string | null, now?: Date): string | null {
  if (!value) {
    return null;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : shortDay(d, now);
}
