/**
 * The Auctions page: which lots are in which list, in what order, and what is
 * said about each. The local sold prices may sort the list and be shown as
 * local sold prices. They must never read as what a home is worth.
 */
import { describe, expect, test } from 'vitest';
import {
  type AuctionAsk,
  type Sortable,
  fitsAsk,
  inOrder,
  lotHref,
  pickedLots,
  readLotAsk,
} from '../lib/auction-ask';
import { soonCard, unsoldCard } from '../lib/auction-cards';
import type { UnsoldRow } from '../lib/unsold-rows';

const NOW = new Date('2026-12-26T09:00:00Z');

const row = (over: Partial<UnsoldRow> = {}): UnsoldRow => ({
  id: 'lot-1',
  sourceHouse: 'auction_house_uk',
  branch: 'North West',
  lotNumber: '12A',
  address: '14 MILL RACE, SALFORD, GREATER MANCHESTER, M7 1ZZ',
  postcode: 'M7 1ZZ',
  propertyType: 'terraced_house',
  summary: '3 Bed Terraced House',
  guidePriceMinPence: 14_500_000,
  guidePriceMaxPence: 14_500_000,
  availablePricePence: null,
  auctionDate: '2026-12-14T12:00:00Z',
  lotUrl: 'https://example.com/lot/1',
  firstSeenAt: '2026-12-24T07:00:00Z',
  status: 'new',
  inArea: false,
  score: 10,
  worthACall: true,
  reasons: ['Executor sale', 'Freehold house'],
  cautions: [],
  headline: null,
  tenure: 'freehold',
  branchPhone: '0161 496 0200',
  rentPerYearPence: null,
  askHistoryPence: [16_000_000, 14_500_000],
  local: null,
  ...over,
});
const card = (over: Partial<UnsoldRow> = {}) => unsoldCard(row(over), NOW);
const value = (c: { facts: { label: string; value: string }[] }, l: string) =>
  c.facts.find((f) => f.label === l)?.value;

const ask = (over: Partial<AuctionAsk> = {}): AuctionAsk => ({
  ...readLotAsk(new URLSearchParams(), 'unsold'),
  ...over,
});
const lot = (over: Partial<Sortable> = {}): Sortable => ({
  soon: false,
  status: 'new',
  worth: false,
  mine: false,
  type: 'terraced_house',
  pence: 14_500_000,
  postcode: 'M7 1ZZ',
  score: 0,
  found: 0,
  ...over,
});

describe('what is in the address', () => {
  test('survives a round trip', () => {
    const want = ask({
      list: 'contacted',
      order: 'cheapest',
      mine: true,
      kind: 'flat',
      upTo: 150_000,
      at: 'M40',
    });
    const query = new URLSearchParams(lotHref(want).split('?')[1]);
    expect(readLotAsk(query, 'worth')).toEqual(want);
  });

  test('anything it does not know is left out', () => {
    const q = new URLSearchParams('list=nope&sort=1&kind=castle&to=7&at=m4 0;');
    expect(readLotAsk(q, 'worth')).toEqual(ask({ list: 'worth', at: 'M40' }));
  });
});

describe('which list a lot is in', () => {
  test('one we have dealt with leaves the lists of new ones', () => {
    for (const status of ['contacted', 'passed'] as const) {
      const done = lot({ status, worth: true });
      expect(fitsAsk(done, ask({ list: 'worth' }))).toBe(false);
      expect(fitsAsk(done, ask({ list: 'unsold' }))).toBe(false);
      expect(fitsAsk(done, ask({ list: status }))).toBe(true);
    }
  });

  test('one that has not been to auction yet is only under Coming up', () => {
    const soon = lot({ soon: true });
    expect(fitsAsk(soon, ask({ list: 'soon' }))).toBe(true);
    expect(fitsAsk(soon, ask())).toBe(false);
  });

  test('the start of a postcode, however it is typed', () => {
    expect(fitsAsk(lot(), ask({ at: 'M71' }))).toBe(true);
    expect(fitsAsk(lot({ postcode: 'M70 1ZZ' }), ask({ at: 'M71' }))).toBe(
      false
    );
  });

  test('a lot with no price is not hidden by a limit', () => {
    const limit = ask({ upTo: 100_000 });
    expect(fitsAsk(lot(), limit)).toBe(false);
    expect(fitsAsk(lot({ pence: null }), limit)).toBe(true);
  });
});

test('best first, then our own areas, then the newest', () => {
  const lots = [
    lot({ postcode: 'old', score: 5, found: 1 }),
    lot({ postcode: 'new', score: 5, found: 9 }),
    lot({ postcode: 'ours', score: 5, found: 1, mine: true }),
    lot({ postcode: 'best', score: 12, pence: null }),
  ];
  const order = (o: AuctionAsk['order']) =>
    inOrder(lots, ask({ order: o })).map((l) => l.postcode);
  expect(order('best')).toEqual(['best', 'ours', 'new', 'old']);
  expect(order('newest')[0]).toBe('new');
  // No price is not the cheapest.
  expect(order('cheapest').at(-1)).toBe('best');
});

test('each thing picked can be taken off alone', () => {
  const now = ask({ mine: true, upTo: 200_000, at: 'M7' });
  const picked = pickedLots(now);
  expect(picked.map((p) => p.title)).toEqual([
    'My areas',
    'Up to £200,000',
    'Postcode M7',
  ]);
  expect(picked[1].off).toEqual({ ...now, upTo: null });
});

describe('what is said about an unsold lot', () => {
  test('the postcode once, and no capitals', () => {
    expect(card().address).toBe('14 Mill Race, Salford, Greater Manchester');
    expect(card().postcode).toBe('M7 1ZZ');
  });

  test('freehold is said once', () => {
    expect(card().about).toBe('3 Bed Terraced House, freehold');
    expect(card().why).toEqual(['Executor sale']);
  });

  test('what it can be bought at now comes before the guide it missed', () => {
    expect(card()).toMatchObject({
      price: '£145,000',
      priceNote: 'was the guide',
    });
    expect(card({ availablePricePence: 14_000_000 })).toMatchObject({
      price: '£140,000',
      priceNote: 'asking now',
    });
    expect(card({ guidePriceMinPence: null })).toMatchObject({
      price: 'No price given',
      priceNote: null,
    });
    expect(value(card(), 'Price each time')).toBe('£160,000, then £145,000');
  });

  test('who to ring, and when it did not sell', () => {
    expect(card().who).toBe(
      'Auction House North West. Did not sell on 14 Dec.'
    );
    // The page printed no date, so none is made up.
    const clive = card({
      sourceHouse: 'clive_emson',
      branch: 'Kent',
      auctionDate: null,
    });
    expect(clive.who).toBe('Clive Emson. Did not sell.');
    expect(value(clive, 'Did not sell on')).toBeUndefined();
  });

  test('a tenure the page does not know is a question, not an answer', () => {
    const c = card({ tenure: 'See Legal Pack' });
    expect(c.about).toBe('3 Bed Terraced House');
    expect(value(c, 'Freehold or leasehold')).toBe('Ask the auctioneer');
  });

  test('local sold prices never read as what this home is worth', () => {
    const c = card({
      local: {
        kind: 'terraced',
        count: 23,
        medianPence: 18_234_500,
        samePostcode: [{ pricePence: 17_500_000, date: '2026-06-01' }],
      },
    });
    expect(c.nearby).toBe('Local terraced houses sold for about £182,000.');
    const fact = c.facts.find((f) => f.label === 'Local sold prices');
    expect(fact?.note).toContain('It is not a valuation.');
    expect(value(c, 'Sold in the same postcode')).toBe('£175,000 in June 2026');
  });
});

describe('what is said about a lot coming up', () => {
  const soon = (visualAssessment: unknown = null) =>
    soonCard(
      {
        id: 'soon-1',
        sourceHouse: 'savills',
        sourceLotRef: '14',
        auctionDate: new Date('2027-01-07T12:00:00Z'),
        address: '5 Beaumont Rise, Gillingham',
        postcode: 'ME7 2ZZ',
        propertyType: 'flat',
        guidePriceMinPence: 9_000_000,
        guidePriceMaxPence: 11_000_000,
        lotUrl: null,
        createdAt: NOW,
        visualAssessment,
      },
      NOW
    );

  test('the guide, the day and the lot', () => {
    expect(soon()).toMatchObject({
      price: '£90,000 to £110,000',
      day: 'Thursday 7 January',
      who: 'Savills. Lot 14.',
      why: [],
      check: [],
    });
  });

  test('a home in a bad way is something to check', () => {
    const bad = soon({ condition: 'derelict', flags: ['roof_damage'] });
    expect(bad.check).toEqual(['Looks derelict in the photos']);
    expect(bad.why).toEqual([]);
    expect(bad.facts.at(-1)?.note).toBe('Seen: roof damage.');
  });
});
