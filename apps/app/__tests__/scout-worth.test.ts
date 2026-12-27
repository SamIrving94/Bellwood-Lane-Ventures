import {
  type Valued,
  bySize,
  plainReason,
  readWorth,
  soldInPostcode,
  soldNearby,
} from '@/lib/scout-worth';
import { describe, expect, it } from 'vitest';

const now = new Date('2026-12-26T12:00:00Z');
const home = (avmFull: object, pricePence: number | null = 18_500_000) => ({
  propertyData: { pricePence },
  avmFull: {
    pointEstimatePence: 22_000_000,
    finalOfferPence: 17_000_000,
    comparableCount: 7,
    confidenceLevel: 'high',
    avmSources: 'propertydata_radius(7@0.5)',
    fetchedAt: '2026-12-24T09:00:00Z',
    ...avmFull,
  },
});
const valued = (avmFull: object = {}, price?: number | null) =>
  readWorth(home(avmFull, price), now) as Valued;

describe('what a home is worth', () => {
  it('is never a figure with no sold homes behind it', () => {
    expect(readWorth(home({ comparableCount: 0 }), now).kind).toBe(
      'groundless'
    );
    expect(readWorth(home({ avmSources: 'hmlr_synthetic(3)' }), now).kind).toBe(
      'groundless'
    );
    expect(
      JSON.stringify(readWorth(home({ comparableCount: 0 }), now))
    ).not.toMatch(/22/);
  });

  it('says why there is no figure', () => {
    const none = readWorth(
      home({
        pointEstimatePence: null,
        noValuationReason: 'sources_unavailable',
        noValuationTried: ['half a mile', 'the postcode'],
      }),
      now
    );
    expect(none).toMatchObject({
      kind: 'none',
      tried: ['half a mile', 'the postcode'],
      day: '24 Dec',
    });
    expect(none.kind === 'none' && none.why).toContain('Land Registry');
  });

  it('is not asked yet when nothing was saved', () => {
    expect(readWorth({}, now)).toEqual({ kind: 'never' });
    expect(readWorth(null, now)).toEqual({ kind: 'never' });
  });

  it('falls back on the quick estimate, and says it is rough', () => {
    expect(
      readWorth(
        {
          propertyData: { pricePence: 200 },
          snapshot: { avm: { estimatePence: 300 } },
        },
        now
      )
    ).toEqual({ kind: 'rough', figure: 300, asking: 200, range: null });
  });

  it('puts the asking price and our offer beside the figure', () => {
    expect(valued()).toMatchObject({
      askingUnder: 16,
      offerUnder: 23,
      sure: 'We are quite sure of it, from 7 homes sold nearby.',
    });
  });

  it('is only strong when we are sure', () => {
    expect(valued().verdict.title).toBe('A strong one');
    expect(valued({ confidenceLevel: 'medium' }).verdict).toMatchObject({
      tone: 'warn',
      title: 'Promising, but check it',
    });
  });

  it.each([
    [20_000_000, 'Worth a look'],
    [21_600_000, 'Not much in it'],
    [22_000_000, 'Not much in it'],
    [25_000_000, 'Too dear as it stands'],
  ])('asking %d is "%s"', (price, title) => {
    expect(valued({}, price).verdict.title).toBe(title);
  });

  it('never rules a home out on a figure we are not sure of', () => {
    expect(valued({ confidenceLevel: 'low' }, 25_000_000).verdict.title).toBe(
      'Looks dear, but check it'
    );
  });

  it('sends a shared house to be valued by hand, whatever the price', () => {
    expect(valued({ hmoLikely: true }).verdict.title).toBe(
      'Value this one by hand'
    );
  });

  it('has nothing to compare when there is no asking price', () => {
    const v = valued({}, null);
    expect(v.askingUnder).toBeNull();
    expect(v.verdict.title).toBe('No asking price');
  });

  it('shows the honest range, and the narrow one only without it', () => {
    expect(
      valued({ typicalRange: { low: 170_000, high: 260_000, withinPct: 22 } })
        .range
    ).toEqual({
      low: 17_000_000,
      high: 26_000_000,
      words: '8 in 10 homes like this sell for £170,000 to £260,000.',
    });
    expect(
      valued({ lowPence: 21_000_000, highPence: 23_000_000 }).range
    ).toMatchObject({
      low: 21_000_000,
      words: 'Our lowest and highest figures are £210,000 to £230,000.',
    });
    expect(valued().range).toBeNull();
  });

  it('keeps every warning the engine gave', () => {
    const { checks } = valued({
      avmSources: 'hmlr_ppd_sector(5)',
      secondCheckRequired: true,
      secondCheckReasons: ['The comps may be the wrong kind of home.'],
      assumedPropertyType: 'terraced',
      requiresReview: true,
    });
    expect(checks).toHaveLength(4);
    expect(checks[1]).toBe(
      'The homes we compared it with may be the wrong kind of home.'
    );
  });

  it('says how far apart the figures are when no reason was kept', () => {
    expect(
      valued({ secondCheckRequired: true, intervalWidthRatio: 0.34 }).checks
    ).toEqual(['Our lowest and highest figures are 34% apart.']);
  });

  it('says what its own last sale did to the figure', () => {
    expect(
      valued({
        ownSaleBlend: {
          salePrice: 150_000,
          saleDate: '2016-05-02',
          indexedPrice: 212_000,
          weight: 0.6,
          compEstimate: 225_000,
        },
      }).notes
    ).toEqual([
      "It last sold for £150,000 in 2016. That is £212,000 at today's local prices, and it makes up 60% of our figure. Homes sold nearby alone say £225,000.",
    ]);
  });
});

describe('the engine in plain words', () => {
  it.each([
    [
      'The valuation range is 34% of the estimate, wider than our 15% bound.',
      'Our lowest and highest figures are 34% apart. More than 15% needs a second look.',
    ],
    [
      'The 2 nearest sales (median £210,000) are 18% below the 5 further out (median £255,000), and they carry 60% of the comp figure. Check whether the nearest sales are like-for-like.',
      'The 2 nearest sales (middle price £210,000) are 18% below the 5 further out (middle price £255,000), and they carry 60% of our figure. Check whether the nearest sales are really the same kind of home.',
    ],
    ['Something new.', 'Something new.'],
  ])('%s', (said, plain) => {
    expect(plainReason(said)).toBe(plain);
  });
});

describe('homes sold nearby', () => {
  it('says when, how far and for how much', () => {
    expect(
      soldNearby(
        home({
          comparables: [
            {
              address: '14 Mill Race',
              postcode: 'CT1 9ZY',
              soldPricePence: 21_000_000,
              adjustedPricePence: 21_700_000,
              date: '2026-03-04',
              distanceMiles: 0.3,
              pricePerSqft: 284,
            },
            { soldPricePence: 1_000, adjustedPricePence: 1_000, date: 'x' },
          ],
        })
      )
    ).toEqual([
      {
        address: '14 Mill Race',
        href: 'https://www.rightmove.co.uk/house-prices/CT19ZY.html',
        price: '£210,000',
        today: '£217,000',
        about: 'Mar 2026, 0.3 miles away, £284 a sq ft',
      },
      {
        address: 'Address not given',
        href: null,
        price: '£10',
        today: null,
        about: '',
      },
    ]);
    expect(soldNearby({})).toEqual([]);
    expect(soldInPostcode({})).toEqual([]);
  });

  it('prices the home by its size, or says why it could not', () => {
    const by = (sqftEvidence: object, more = {}) =>
      bySize(home({ sqftEvidence, ...more }));
    expect(
      by({
        source: 'matched_comps',
        poundsPerSqft: 291,
        matchedCount: 6,
        sqftEstimatePence: 25_700_000,
        weight: 0.7,
        sizeVsCompsPct: 0.24,
      })
    ).toEqual([
      'Homes nearby sold for about £291 a sq ft (6 with a known size).',
      'By size alone this one comes to £257,000. That is 70% of how we got our figure.',
      'It is 24% bigger than the homes we compared it with, so what they sold for can mislead.',
    ]);
    expect(by({ matchedCount: 0 })[0]).toContain('do not know its size');
    expect(
      by(
        { matchedCount: 1 },
        { floorAreaSqm: 80, floorAreaSource: 'epc_uprn' }
      )[0]
    ).toContain('Too few');
    expect(bySize({})).toEqual([]);
  });
});
