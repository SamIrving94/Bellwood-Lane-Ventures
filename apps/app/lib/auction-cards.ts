import type { Sortable } from './auction-ask';
import { aboutPounds, pounds } from './money';
import type { Fact } from './scout-facts';
import { shortDay, ukDayTitle } from './uk-time';
import type { UnsoldRow } from './unsold-rows';
import { calmAddress } from './words';

/**
 * An auction lot in the words the Auctions page shows: what is on its card,
 * and what opens when the card is tapped. A fact nobody printed is left out.
 * The local sold prices here only help somebody decide whether to ring. They
 * are never a valuation, and never go to a seller. Pure, and tested
 * (__tests__/auctions.test.ts).
 */

export type LotCard = Sortable & {
  id: string;
  address: string;
  /** "£145,000", or that there is none. */
  price: string;
  /** "guide", beside the price. */
  priceNote: string | null;
  /** "3 Bed Terraced House, freehold". */
  about: string;
  /** Why it is worth a look, in short sentences. */
  why: string[];
  /** What to be careful of. */
  check: string[];
  nearby: string | null;
  /** The auction house, and when it did not sell. */
  who: string;
  /** Lots coming up are grouped by the day of their sale. */
  day: string | null;
  fresh: boolean;
  phone: string | null;
  href: string | null;
  headline: string | null;
  facts: Fact[];
};

const TYPES: Record<string, string> = {
  terraced_house: 'Terraced house',
  semi_detached: 'Semi-detached house',
  detached: 'Detached house',
  flat: 'Flat',
  commercial: 'Shop or office',
  land: 'Land',
};
const typeName = (type: string) => TYPES[type] ?? 'Not a plain house or flat';

const LOCAL_KINDS: Record<string, string> = {
  flat: 'flats',
  terraced: 'terraced houses',
  semi: 'semis',
  detached: 'detached houses',
};

const NEW_FOR_DAYS = 7;
const DAY_MS = 86_400_000;

/** The postcode has its own line, so it is not said twice. */
function placeOf(address: string, postcode: string): string {
  const end = address.toUpperCase().lastIndexOf(postcode.toUpperCase());
  const place = end > 0 ? address.slice(0, end) : address;
  return calmAddress(place.replace(/[\s,]+$/, ''));
}

const span = (min: number, max: number | null) =>
  max !== null && max !== min
    ? `${pounds(min)} to ${pounds(max)}`
    : pounds(min);

/** What it can be bought at now, else the guide it did not reach. */
function unsoldPrice(l: UnsoldRow) {
  if (l.availablePricePence !== null) {
    return {
      pence: l.availablePricePence,
      price: pounds(l.availablePricePence),
      priceNote: 'asking now',
    };
  }
  if (l.guidePriceMinPence !== null) {
    return {
      pence: l.guidePriceMinPence,
      price: span(l.guidePriceMinPence, l.guidePriceMaxPence),
      priceNote: 'was the guide',
    };
  }
  return { pence: null, price: 'No price given', priceNote: null };
}

/** "freehold". What a page says when it does not know is not worth a word. */
const tenureOf = (tenure: string | null) =>
  tenure && /^(free|lease)hold/i.test(tenure) ? tenure.toLowerCase() : null;

function houseName(source: string, branch: string | null): string {
  if (source === 'auction_house_uk') {
    return branch ? `Auction House ${branch}` : 'Auction House UK';
  }
  return (
    { clive_emson: 'Clive Emson', savills: 'Savills' }[source] ??
    source
      .replace(/_/g, ' ')
      .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
  );
}

const monthOf = (isoDay: string) =>
  new Date(`${isoDay}T12:00:00Z`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });

function unsoldFacts(l: UnsoldRow, now: Date): Fact[] {
  const facts: Fact[] = [];
  if (l.askHistoryPence.length > 1) {
    facts.push({
      label: 'Price each time',
      value: l.askHistoryPence.map(pounds).join(', then '),
    });
  }
  if (l.auctionDate) {
    facts.push({
      label: 'Did not sell on',
      value: shortDay(new Date(l.auctionDate), now),
    });
  }
  if (l.lotNumber) {
    facts.push({ label: 'Lot number', value: l.lotNumber });
  }
  facts.push({
    label: 'Freehold or leasehold',
    value:
      tenureOf(l.tenure)?.replace(/^./, (c) => c.toUpperCase()) ??
      'Ask the auctioneer',
  });
  if (l.rentPerYearPence !== null) {
    facts.push({
      label: 'Rent',
      value: `${pounds(l.rentPerYearPence)} a year`,
      note: 'As the auctioneer states it',
    });
  }
  if (l.local) {
    const kind = LOCAL_KINDS[l.local.kind] ?? 'homes';
    facts.push({
      label: 'Local sold prices',
      value: `About ${aboutPounds(l.local.medianPence)}`,
      note: `The middle of ${l.local.count} ${kind} sold near here since January last year, in any condition. It is not a valuation.`,
    });
    if (l.local.samePostcode.length > 0) {
      facts.push({
        label: 'Sold in the same postcode',
        value: l.local.samePostcode
          .map((s) => `${pounds(s.pricePence)} in ${monthOf(s.date)}`)
          .join(', '),
      });
    }
  }
  return facts;
}

export function unsoldCard(l: UnsoldRow, now: Date): LotCard {
  const house = houseName(l.sourceHouse, l.branch);
  const kind = LOCAL_KINDS[l.local?.kind ?? ''] ?? 'homes';
  return {
    id: l.id,
    soon: false,
    status:
      l.status === 'contacted' || l.status === 'passed' ? l.status : 'new',
    worth: l.worthACall,
    mine: l.inArea,
    type: l.propertyType,
    score: l.score,
    found: Date.parse(l.firstSeenAt),
    postcode: l.postcode,
    address: placeOf(l.address, l.postcode),
    ...unsoldPrice(l),
    about: [l.summary ?? typeName(l.propertyType), tenureOf(l.tenure)]
      .filter(Boolean)
      .join(', '),
    // The line above says freehold, and what kind of house.
    why: l.reasons.filter((r) => r !== 'Freehold house'),
    check: l.cautions,
    nearby: l.local
      ? `Local ${kind} sold for about ${aboutPounds(l.local.medianPence)}.`
      : null,
    who: l.auctionDate
      ? `${house}. Did not sell on ${shortDay(new Date(l.auctionDate), now)}.`
      : `${house}. Did not sell.`,
    day: null,
    fresh: now.getTime() - Date.parse(l.firstSeenAt) < NEW_FOR_DAYS * DAY_MS,
    phone: l.branchPhone,
    href: l.lotUrl,
    headline: l.headline,
    facts: unsoldFacts(l, now),
  };
}

export type StoredLot = {
  id: string;
  sourceHouse: string;
  sourceLotRef: string;
  auctionDate: Date;
  address: string;
  postcode: string;
  propertyType: string;
  guidePriceMinPence: number | null;
  guidePriceMaxPence: number | null;
  lotUrl: string | null;
  createdAt: Date;
  visualAssessment: unknown;
};

/** What the photos show, as a computer saw them. */
const LOOKS: Record<string, string> = {
  pristine: 'Looks like new in the photos',
  fair: 'Looks fair in the photos',
  tired: 'Looks tired in the photos',
  distressed: 'Looks in a bad way in the photos',
  derelict: 'Looks derelict in the photos',
};
const ROUGH = new Set(['distressed', 'derelict']);

export function soonCard(l: StoredLot, now: Date): LotCard {
  const seen = (l.visualAssessment ?? {}) as {
    condition?: string;
    flags?: string[];
    rationale?: string;
  };
  const looks = LOOKS[seen.condition ?? ''] ?? null;
  const flags = Array.isArray(seen.flags)
    ? seen.flags.map((f) => f.replace(/_/g, ' '))
    : [];
  const rough = ROUGH.has(seen.condition ?? '');
  const house = houseName(l.sourceHouse, null);
  const pence = l.guidePriceMinPence ?? l.guidePriceMaxPence;
  return {
    id: l.id,
    soon: true,
    status: 'new',
    worth: false,
    mine: false,
    type: l.propertyType,
    score: 0,
    found: l.createdAt.getTime(),
    postcode: l.postcode,
    address: placeOf(l.address, l.postcode),
    pence,
    price:
      pence === null ? 'No guide price' : span(pence, l.guidePriceMaxPence),
    priceNote: pence === null ? null : 'guide',
    about: typeName(l.propertyType),
    why: looks && !rough ? [looks] : [],
    check: looks && rough ? [looks] : [],
    nearby: null,
    who: `${house}. ${l.sourceLotRef.replace(/^(\d+\w?)$/, 'Lot $1')}.`,
    day: ukDayTitle(l.auctionDate, now),
    fresh: false,
    phone: null,
    href: l.lotUrl,
    headline: null,
    facts: [
      { label: 'Goes to auction', value: ukDayTitle(l.auctionDate, now) },
      { label: 'Auction house', value: house },
      { label: 'Lot', value: l.sourceLotRef.replace(/^lot\s+/i, '') },
      ...(looks
        ? [
            {
              label: 'From the photos',
              value: seen.rationale ?? looks,
              note: flags.length > 0 ? `Seen: ${flags.join(', ')}.` : undefined,
              warn: rough,
            },
          ]
        : []),
    ],
  };
}
