import { describe, expect, it } from 'vitest';
import {
  dayWords,
  factsLine,
  foundAs,
  homeAddress,
  listingLink,
  outsideLink,
  priceStory,
  riskWords,
  sizeOf,
  whyLook,
  worthLine,
  worthOf,
} from '../lib/scout-words';

const home = (source: string, rawPayload: unknown, track = 'volume') => ({
  source,
  leadType: 'distressed',
  track,
  rawPayload,
});

const listing = (propertyData: Record<string, unknown>) =>
  home(`propertydata_${propertyData.listingType}`, { propertyData });

describe('foundAs', () => {
  it('says why it was on a list', () => {
    expect(foundAs(listing({ listingType: 'repossessed-properties' }))).toBe(
      'Repossessed'
    );
    expect(foundAs(home('propertydata_quick-sale-properties', null))).toBe(
      'Wants a quick sale'
    );
  });

  it('tidies a list we have no words for', () => {
    expect(foundAs(listing({ listingType: 'tenanted-properties' }))).toBe(
      'Tenanted'
    );
  });

  it('tells a probate notice from a receiver, both from the Gazette', () => {
    expect(foundAs(home('gazette', {}))).toBe('Probate notice');
    expect(foundAs(home('gazette_receivership', {}))).toBe('With a receiver');
  });

  it('never shows a source as code', () => {
    expect(foundAs(home('something_new', {}))).toBe('Added by hand');
  });
});

describe('whyLook', () => {
  it('leads with the price cut, and does not say "price cut" twice', () => {
    expect(
      whyLook(
        listing({
          listingType: 'reduced-properties',
          discountPercent: 12,
          reductionCount: 2,
          daysOnMarket: 94,
        })
      )
    ).toEqual(['Price cut twice, 12% in all', 'Unsold for 94 days']);
  });

  it('keeps the list it came from when that is the news', () => {
    expect(
      whyLook(
        listing({
          listingType: 'repossessed-properties',
          discountPercent: 5,
          reductionCount: 1,
        })
      )
    ).toEqual(['Repossessed', 'Price cut, 5% in all']);
  });

  it('says a price cut is a cut even with no figure for it', () => {
    expect(whyLook(listing({ listingType: 'reduced-properties' }))).toEqual([
      'Price cut',
    ]);
  });

  it('puts the prime find first', () => {
    expect(
      whyLook(
        home(
          'propertydata_unmodernised-properties',
          {
            propertyData: { listingType: 'unmodernised-properties' },
            primeOpportunity: { isOpportunity: true, discountToArea: 0.18 },
            modernisation: { ripe: true },
          },
          'prime'
        )
      )
    ).toEqual(['Prime area, 18% under its street', 'Needs updating']);
  });

  it('reads the registers', () => {
    expect(
      whyLook(
        home('planning_negative', {
          planning: { decisionRating: 'negative', proposal: 'A loft room' },
        })
      )
    ).toEqual(['Planning refused: A loft room']);
    expect(
      whyLook(
        home('hmo_register', {
          hmo: { licenceExpiringSoon: true, licenceExpiry: '14 March 2027' },
        })
      )
    ).toEqual(['Shared house, licence runs out on 14 March 2027']);
    expect(
      whyLook(home('gazette', { solicitorFirm: 'Made Up and Partners' }))
    ).toEqual(['Probate notice, with Made Up and Partners']);
  });

  it('never names the person who died', () => {
    const said = whyLook(
      home('gazette', { gazette: { deceasedName: 'A Made Up Name' } })
    ).join(' ');
    expect(said).not.toContain('Made Up Name');
  });

  it('always has something to say', () => {
    expect(whyLook(home('propertydata_x', null)).length).toBeGreaterThan(0);
    expect(whyLook(home('', undefined))).toEqual(['Added by hand']);
  });
});

describe('factsLine', () => {
  it('reads like a person said it', () => {
    expect(
      factsLine({
        propertyData: {
          bedrooms: 3,
          propertyType: 'terraced_house',
          listingSqft: 1240,
        },
      })
    ).toBe('3 bed terraced house, 1,240 sq ft');
    expect(factsLine({ propertyData: { bedrooms: 2 } })).toBe('2 bed home');
    expect(
      factsLine({ propertyData: { propertyType: 'flat-maisonette' } })
    ).toBe('Flat');
  });

  it('is null when nothing is known', () => {
    expect(factsLine(null)).toBeNull();
    expect(factsLine({ propertyData: {} })).toBeNull();
  });
});

describe('sizeOf', () => {
  it("trusts the home's own certificate over the listing", () => {
    expect(
      sizeOf({
        avmFull: { floorAreaSqm: 82, floorAreaSource: 'epc_uprn' },
        propertyData: { listingSqft: 999 },
      })
    ).toEqual({ sqft: 883, sqm: 82, from: 'own' });
  });

  it('says when a size was only looked up by address', () => {
    expect(sizeOf({ propertyEpc: { floorAreaSqm: 50 } })?.from).toBe('unsure');
  });
});

describe('worthOf', () => {
  const avm = { pointEstimatePence: 30_000_000, comparableCount: 7 };

  it('compares our figure with what they ask', () => {
    const worth = worthOf({
      avmFull: avm,
      propertyData: { pricePence: 25_000_000 },
    });
    expect(worth).toEqual({ pence: 30_000_000, under: 17 });
    expect(worth && worthLine(worth)).toBe(
      'We say £300,000. They ask 17% less.'
    );
  });

  it('says over and about the same', () => {
    expect(worthLine({ pence: 30_000_000, under: -12 })).toBe(
      'We say £300,000. They ask 12% more.'
    );
    expect(worthLine({ pence: 30_000_000, under: 2 })).toBe(
      'We say £300,000. They ask about the same.'
    );
    expect(worthLine({ pence: 30_000_000, under: null })).toBe(
      'We say £300,000.'
    );
  });

  it('is no value at all without sold homes behind it', () => {
    expect(worthOf({ avmFull: { ...avm, comparableCount: 0 } })).toBeNull();
    expect(
      worthOf({ avmFull: { ...avm, avmSources: 'hmlr_synthetic(3)' } })
    ).toBeNull();
    expect(worthOf({ avmFull: { ...avm, hmoLikely: true } })).toBeNull();
    expect(worthOf({ avmFull: { pointEstimatePence: null } })).toBeNull();
    expect(worthOf(null)).toBeNull();
  });
});

describe('riskWords', () => {
  it('says each as part of a sentence', () => {
    expect(riskWords('flood: high')).toBe('high flood risk');
    expect(riskWords('EPC F')).toBe('energy rating F');
    expect(riskWords('lease 71y')).toBe('71 years on the lease');
    expect(riskWords('3 planning refusals nearby')).toBe(
      '3 planning refusals nearby'
    );
  });
});

describe('listingLink', () => {
  it("goes to the portal, not through PropertyData's own site", () => {
    expect(
      listingLink('https://propertydata.co.uk/outbound/rightmove/12345')
    ).toEqual({
      href: 'https://www.rightmove.co.uk/properties/12345',
      title: 'Rightmove',
    });
    expect(
      listingLink('https://propertydata.co.uk/outbound/elsewhere/12345')
    ).toBeNull();
  });

  it('leaves out anything that is not a web address', () => {
    expect(listingLink('javascript:alert(1)')).toBeNull();
    expect(listingLink(null)).toBeNull();
    expect(
      outsideLink({ planning: { url: 'javascript:alert(1)' } })
    ).toBeNull();
  });

  it('falls back to the council page', () => {
    expect(outsideLink({ planning: { url: 'https://example.com/1' } })).toEqual(
      { href: 'https://example.com/1', title: 'the council page' }
    );
  });
});

describe('the small words', () => {
  it('uses the house number when somebody worked it out', () => {
    expect(
      homeAddress('Tannery Lane', {
        avmFull: { resolvedAddress: '4 Tannery Lane' },
      })
    ).toBe('4 Tannery Lane');
    expect(homeAddress('Tannery Lane', null)).toBe('Tannery Lane');
  });

  it('tells how the price has moved', () => {
    expect(
      priceStory({
        propertyData: {
          pricePence: 25_000_000,
          originalPricePence: 28_000_000,
          daysSincePriceChange: 1,
        },
      })
    ).toBe('Was £280,000, last cut 1 day ago.');
    expect(
      priceStory({
        propertyData: { pricePence: 1, originalPricePence: 1 },
      })
    ).toBeNull();
  });

  it('writes a stored date, and leaves words alone', () => {
    const now = new Date('2026-12-26T12:00:00Z');
    expect(dayWords('2026-12-01', now)).toBe('1 Dec');
    expect(dayWords('soon', now)).toBe('soon');
    expect(dayWords(null)).toBeNull();
  });
});
