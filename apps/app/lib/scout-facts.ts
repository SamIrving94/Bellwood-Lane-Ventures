import { pounds } from './money';
import { noteWords } from './score-words';
import {
  type Bag,
  type OutsideLink,
  type ScoutedHome,
  type Size,
  bag,
  foundAs,
  listingLink,
  number,
  sizeOf,
  text,
} from './scout-words';
import { shortDay } from './uk-time';

/**
 * Everything else we know about a scouted home, sorted into the rows its own
 * page folds away. A fact we do not have is left out, never a dash: a row of
 * dashes is something to read that says nothing. Pure, and tested
 * (__tests__/scout-facts.test.ts).
 */

export type Fact = {
  label: string;
  value: string;
  note?: string;
  /** Worth a second look. */
  warn?: boolean;
};

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
const capital = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const known = (facts: (Fact | false | null | undefined | '' | 0)[]): Fact[] =>
  facts.filter((f): f is Fact => Boolean(f));

const day = (v: unknown, now: Date): string | null => {
  const words = text(v);
  if (!words) {
    return null;
  }
  const d = new Date(words);
  return Number.isNaN(d.getTime()) ? words : shortDay(d, now);
};

// ─── Why it got its score ─────────────────────────────────────────────────

export type ScoreLine = { label: string; points: number };
export type ScorePart = {
  title: string;
  got: number;
  /** Null for one that only adds or takes away. */
  most: number | null;
};
export type ScoreWhy = {
  /**
   * A model's sentence or two, on the strong ones. The scorer's own line
   * ("Strong lead (82/100) — leading indicator: …") only says the rest again.
   */
  summary: string | null;
  biggest: string | null;
  up: ScoreLine[];
  down: ScoreLine[];
  parts: ScorePart[];
  /** The money part is a guess until somebody values it. */
  guess: boolean;
  missing: string[];
};

/** The scorer's own top marks, in the order they matter. */
const PARTS: [key: string, title: string, most: number | null][] = [
  ['acquisition', 'Chance they will sell', 45],
  ['roi', 'Money in it', 40],
  ['marketTrend', 'Local market', 10],
  ['risk', 'Risks', null],
];

export function scoreWhy(rawPayload: unknown): ScoreWhy {
  const raw = bag(rawPayload);
  const all = (Array.isArray(raw.scoreFactors) ? raw.scoreFactors : [])
    .map(bag)
    .map((f) => ({
      label: noteWords(text(f.label) ?? ''),
      points: number(f.points) ?? 0,
      neutral: f.tone === 'neutral',
    }))
    .filter((f) => f.label);
  const marks = bag(raw.scoreBreakdown);
  const biggest = text(bag(raw.leadingIndicator).label);
  const line = ({ label, points }: ScoreLine) => ({ label, points });
  return {
    summary: text(raw.rationaleLlm),
    biggest: biggest && noteWords(biggest),
    up: all
      .filter((f) => f.points > 0)
      .sort((a, b) => b.points - a.points)
      .map(line),
    down: all
      .filter((f) => f.points < 0)
      .sort((a, b) => a.points - b.points)
      .map(line),
    parts:
      number(marks.acquisition) === null
        ? []
        : PARTS.map(([key, title, most]) => ({
            title,
            most,
            got: number(marks[key]) ?? 0,
          })),
    guess: marks.appraised === false,
    missing: all.filter((f) => f.points === 0 && f.neutral).map((f) => f.label),
  };
}

// ─── What the listing says ────────────────────────────────────────────────

export type ListingSays = {
  /** The estate agent's words, not ours. */
  words: string | null;
  /** What a model read into them, with the line it read it from. */
  push: { strong: boolean; signs: string; quote: string | null } | null;
  /** Is it one for our own book, and why. */
  prime: { holds: boolean; reasons: string[] } | null;
};

const NO_MARGIN = 0.1;

export function listingSays(rawPayload: unknown): ListingSays {
  const raw = bag(rawPayload);
  const read = bag(raw.motivationRead);
  const level = text(read.level);
  const prime = bag(raw.primeOpportunity);
  const reasons = strings(prime.reasons);
  const under = number(prime.discountToArea);
  const holds = prime.isOpportunity === true;
  return {
    words: text(bag(raw.propertyData).summary),
    push:
      level && level !== 'none'
        ? {
            strong: level === 'strong',
            signs: capital(
              strings(read.signals)
                .map((s) => s.replace(/_/g, ' '))
                .join(', ')
            ),
            quote: text(read.evidence),
          }
        : null,
    prime:
      reasons.length > 0
        ? {
            holds,
            reasons:
              !holds && under !== null && under < NO_MARGIN
                ? [
                    ...reasons,
                    'It is priced at or near the rest of its street, so there is no margin in it.',
                  ]
                : reasons,
          }
        : null,
  };
}

// ─── The home and the area ────────────────────────────────────────────────

const SIZE_FROM: Record<Size['from'], string> = {
  own: 'From its own energy certificate',
  typed: 'Typed in by us',
  matched: 'From the energy register, matched by address',
  listing: 'What the listing says. Not checked',
  unsure: 'From the energy register, but not matched to the house number',
};

/** Below this a lease is hard to borrow against, and costs more to extend. */
const SHORT_LEASE_YEARS = 80;

function leaseFact(tenure: Bag): Fact | null {
  const kind = text(tenure.tenure);
  if (!kind || kind === 'unknown') {
    return null;
  }
  const years = number(tenure.remainingLeaseYears);
  const short = years !== null && years < SHORT_LEASE_YEARS;
  return {
    label: 'Freehold or leasehold',
    value: capital(kind),
    ...(years !== null && { note: `${years} years left`, warn: short }),
  };
}

const HIGH_FLOOD = /high/i;

export function homeFacts(rawPayload: unknown): Fact[] {
  const raw = bag(rawPayload);
  const snapshot = bag(raw.snapshot);
  const size = sizeOf(rawPayload);
  const avm = bag(raw.avmFull);
  const perSqft = number(avm.pricePerSqft);
  const nearby = number(bag(avm.sqftEvidence).poundsPerSqft);
  const days = number(bag(raw.propertyData).daysOnMarket);
  const tax = bag(snapshot.councilTax);
  const bill = number(tax.averageAnnualBill);
  const band = text(tax.band);
  const flood = bag(snapshot.flood);
  const risk = text(flood.floodRisk) ?? text(flood.riversAndSea);
  const energy = text(bag(snapshot.epc).rating);
  const aYear = bill && `About ${pounds(Math.round(bill) * 100)} a year here`;
  return known([
    size && {
      label: 'Size',
      value: `${size.sqft.toLocaleString('en-GB')} sq ft${size.sqm ? ` (${size.sqm} m²)` : ''}`,
      note: SIZE_FROM[size.from],
      warn: size.from === 'unsure',
    },
    perSqft && {
      label: 'Our figure for its size',
      value: `£${perSqft.toLocaleString('en-GB')} a sq ft`,
      ...(nearby && {
        note: `Homes nearby sold for £${nearby.toLocaleString('en-GB')}`,
      }),
    },
    leaseFact(bag(snapshot.tenure)),
    energy && { label: 'Energy rating', value: energy },
    (band || aYear) && {
      label: 'Council tax',
      value: band ? `Band ${band}` : (aYear as string),
      ...(band && aYear && { note: aYear }),
    },
    risk && {
      label: 'Flood risk',
      value: capital(risk),
      warn: HIGH_FLOOD.test(risk),
    },
    days !== null && {
      label: 'On the market',
      value: `${days} ${days === 1 ? 'day' : 'days'}`,
    },
  ]);
}

/** The home in one line: what is wrong with it, else what it is. */
export function homeLine(facts: Fact[]): string | null {
  const one = (label: string) => facts.find((f) => f.label === label);
  const lease = one('Freehold or leasehold');
  const flood = one('Flood risk');
  const wrong = [
    lease?.warn && `${lease.note} on the lease`,
    flood?.warn && `${flood.value.toLowerCase()} flood risk`,
  ].filter(Boolean);
  if (wrong.length > 0) {
    return capital(wrong.join(', '));
  }
  const energy = one('Energy rating');
  const size = one('Size');
  const plain = [
    lease && lease.value.toLowerCase(),
    size && size.value.replace(/ \(.*\)$/, ''),
    energy && `energy rating ${energy.value}`,
  ].filter(Boolean);
  return plain.length > 0 ? capital(plain.join(', ')) : null;
}

const move = (percent: number) =>
  `${percent > 0 ? 'Up' : 'Down'} ${Math.abs(percent).toFixed(1)}%`;

export function areaFacts(
  rawPayload: unknown,
  marketTrend: string | null
): Fact[] {
  const snapshot = bag(bag(rawPayload).snapshot);
  const growth = bag(snapshot.growth);
  const rent = number(bag(snapshot.yields).averageYieldPct);
  const demand = number(snapshot.demandScore);
  const buyers = text(snapshot.demandRating);
  const toSell = number(snapshot.daysOnMarketAvg);
  const next = number(growth.forecastGrowthPct);
  const five = number(growth.fiveYearGrowthPct);
  const asking = number(bag(snapshot.pricesPerSqf).averagePerSqft);
  return known([
    marketTrend && { label: 'Prices here', value: capital(marketTrend) },
    (buyers || demand !== null) && {
      label: 'Buyers',
      value: buyers ?? `${demand} out of 100`,
    },
    toSell !== null && {
      label: 'Time to sell',
      value: `About ${Math.round(toSell)} days`,
    },
    next !== null && { label: 'Next year, forecast', value: move(next) },
    five !== null && { label: 'Last five years', value: move(five) },
    rent && {
      label: 'Rent in a year',
      value: `${rent.toFixed(1)}% of the price`,
    },
    asking && {
      label: 'What others ask',
      value: `£${Math.round(asking).toLocaleString('en-GB')} a sq ft`,
    },
  ]);
}

export type Struggling = {
  address: string;
  about: string;
  href: string | null;
};

/** Others close by that are not selling: what we would be up against. */
export function strugglingNearby(rawPayload: unknown): {
  words: string;
  homes: Struggling[];
} | null {
  const signals = bag(bag(bag(rawPayload).avmFull).marketSignals);
  const all = Array.isArray(signals.nearby) ? signals.nearby.map(bag) : [];
  if (all.length === 0) {
    return null;
  }
  const n = number(signals.nearbyDistressCount) ?? all.length;
  const miles = number(signals.radiusMiles);
  return {
    words: `${n} ${n === 1 ? 'other is' : 'others are'} struggling to sell${miles ? ` within ${miles} miles` : ' nearby'}. The biggest price cuts first.`,
    homes: all.map((h) => {
      const beds = number(h.bedrooms);
      const price = number(h.pricePence);
      const cut = number(h.discountPercent);
      const days = number(h.daysOnMarket);
      return {
        address: text(h.address) ?? 'Address not given',
        href: listingLink(text(h.listingUrl))?.href ?? null,
        about: [
          beds && `${beds} bed`,
          price && pounds(price),
          cut && `cut by ${Math.round(cut)}%`,
          days && `listed for ${days} days`,
        ]
          .filter(Boolean)
          .join(', '),
      };
    }),
  };
}

/** It has a buyer already. The first thing to know, so it is said up top. */
export const underOffer = (rawPayload: unknown): boolean =>
  bag(bag(bag(rawPayload).avmFull).marketSignals).sstc === true;

// ─── Registers ────────────────────────────────────────────────────────────

const RATED: Record<string, string> = {
  negative: 'Refused',
  positive: 'Granted',
};

export function planningFacts(rawPayload: unknown, now = new Date()): Fact[] {
  const p = bag(bag(rawPayload).planning);
  const rated = RATED[text(p.decisionRating) ?? ''];
  const decision = text(p.decision) ?? rated;
  const received = day(p.receivedAt, now);
  const decided = day(p.decidedAt, now);
  const status = text(p.status);
  const council = text(p.authority);
  const reference = text(p.reference);
  const proposal = text(p.proposal);
  return known([
    proposal && { label: 'They asked for', value: proposal },
    decision && {
      label: 'The council said',
      value: decision,
      ...(decided && { note: decided }),
    },
    !decision && status && { label: 'Where it is', value: status },
    received && { label: 'Asked on', value: received },
    council && { label: 'Council', value: council },
    reference && { label: 'Their reference', value: reference },
  ]);
}

export function sharedHouseFacts(rawPayload: unknown): Fact[] {
  const hmo = bag(bag(rawPayload).hmo);
  const ends = text(hmo.licenceExpiry);
  const kind = text(hmo.licenceType);
  const council = text(hmo.council);
  return known([
    ends && {
      label: 'Licence runs out',
      value: ends,
      ...(hmo.licenceExpiringSoon === true && {
        note: 'Within a year',
        warn: true,
      }),
    },
    kind && { label: 'Kind of licence', value: kind },
    council && { label: 'Council', value: council },
  ]);
}

const longDay = (v: unknown): string | null => {
  const iso = text(v);
  if (!iso) {
    return null;
  }
  const d = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00Z` : iso
  );
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/London',
      });
};

export type Notice = {
  /** The firm the notice says to write to. The way in to the estate. */
  firm: string | null;
  link: string | null;
  facts: Fact[];
  /** The notice gave a care home, so this is where they lived before. */
  formerHome: boolean;
};

/**
 * A probate notice. The name on it is the person who DIED: it is there so a
 * letter can say which estate it is about, and is never a contact.
 */
export function noticeOf(rawPayload: unknown): Notice | null {
  const raw = bag(rawPayload);
  if (typeof raw.gazette !== 'object' || raw.gazette === null) {
    return null;
  }
  const notice = bag(raw.gazette);
  const estate = text(notice.deceasedName);
  const died = longDay(notice.dateOfDeath);
  const published = longDay(raw.grantDate);
  const closes = longDay(notice.claimDeadline);
  const link = text(notice.noticeUrl);
  return {
    firm: text(raw.solicitorFirm),
    link: link && /^https?:\/\//i.test(link) ? link : null,
    formerHome: notice.addressSource === 'former_address',
    facts: known([
      estate && { label: 'The estate of', value: estate },
      died && { label: 'Died', value: died },
      published && { label: 'Notice published', value: published },
      closes && { label: 'Claims close', value: closes },
    ]),
  };
}

// ─── Who sells round here, and where to look it up ────────────────────────

export type Agent = {
  name: string;
  phone: string | null;
  link: string | null;
  about: string | null;
};

export function agentsOf(rawPayload: unknown): Agent[] {
  const all = bag(bag(rawPayload).snapshot).agents;
  return (Array.isArray(all) ? all : [])
    .map(bag)
    .map((a) => {
      const n = number(a.listings);
      const link = text(a.url);
      return {
        name: text(a.name) ?? '',
        phone: text(a.phone),
        link: link && /^https?:\/\//i.test(link) ? link : null,
        about: n ? `${n} ${n === 1 ? 'home' : 'homes'} for sale here` : null,
      };
    })
    .filter((a) => a.name);
}

/** The owner's name is on the title. £7 a copy since 9 Dec 2024 (gov.uk). */
export const landRegistryLink = (place: string) =>
  `https://search-property-information.service.gov.uk/?q=${encodeURIComponent(place)}`;

/** Made from the address alone, so they work for every home. */
export function lookUpLinks(address: string, postcode: string): OutsideLink[] {
  const place = `${address}, ${postcode}`;
  const code = encodeURIComponent(postcode);
  return [
    {
      title: 'Rightmove',
      href: `https://www.rightmove.co.uk/property-for-sale/search.html?searchLocation=${code}`,
    },
    {
      title: 'Zoopla',
      href: `https://www.zoopla.co.uk/for-sale/property/${code}/`,
    },
    {
      title: 'OnTheMarket',
      href: `https://www.onthemarket.com/for-sale/property/${code}/`,
    },
    {
      title: 'Google',
      href: `https://www.google.com/search?q=${encodeURIComponent(place)}`,
    },
    { title: 'Land Registry', href: landRegistryLink(place) },
  ];
}

// ─── Where it came from ───────────────────────────────────────────────────

const BOOKS: [start: string, words: string][] = [
  ['propertydata_', 'A PropertyData list'],
  ['planning_', 'Planning applications'],
  ['hmo_', 'The register of shared houses'],
  ['short_lease', 'Lease lengths, from PropertyData'],
  ['companies_house', 'Companies House'],
  ['gazette', 'The Gazette, the public record of notices'],
  ['hmcts_probate', 'The probate registry'],
  ['brownfield', 'The brownfield land register'],
  ['whatsapp', 'A WhatsApp message we were sent'],
];

export function cameFrom(
  home: ScoutedHome & {
    runDate: Date;
    createdAt: Date;
    sourceTrail: string | null;
  },
  now = new Date()
): Fact[] {
  const book = BOOKS.find(([start]) => home.source.startsWith(start))?.[1];
  return known([
    { label: 'Found in', value: book ?? 'Added by hand', note: foundAs(home) },
    { label: 'Found on', value: shortDay(home.createdAt, now) },
    {
      label: 'Kind of seller',
      value: capital(home.leadType.replace(/_/g, ' ')),
    },
    home.sourceTrail && { label: 'How we got to it', value: home.sourceTrail },
  ]);
}
