import { describe, expect, it } from 'vitest';
import {
  type ListedHome,
  gapWords,
  homeWords,
  moreFacts,
  timeToValue,
  whyNot,
} from '../lib/batch/words';

const HOME: ListedHome = {
  occupancy: null,
  avmConfidence: null,
  comparableCount: null,
  benchmarkUsed: 'trade_offer',
  acceptableTradeOfferPence: 18_100_000,
  priorTradeOfferPence: null,
  floodRisk: null,
  demandRating: null,
  grossYieldPct: null,
};

describe('a home on an uploaded list', () => {
  it('is named the way a person would', () => {
    const home = { bedrooms: 3, mappedType: 'terraced', propertyType: 'x' };
    expect(homeWords({ ...home, condition: 'Needs modernisation' })).toMatch(
      /, needs modernisation$/
    );
    expect(homeWords({ ...home, condition: 'Poor' })).toBe(
      '3 bed terraced house, poor condition'
    );
    expect(
      homeWords({
        bedrooms: null,
        mappedType: null,
        propertyType: '',
        condition: null,
      })
    ).toBe('home');
  });

  it('says how far its price is from what it is worth', () => {
    expect(gapWords(23.4)).toEqual({ words: '23% under', tone: 'good' });
    expect(gapWords(-4.2)).toEqual({ words: '4% over', tone: 'bad' });
    expect(gapWords(-0.3).words).toBe('Same price');
  });

  it('leaves out what nobody knows', () => {
    expect(moreFacts(HOME)).toEqual([]);
    const facts = moreFacts({
      ...HOME,
      avmConfidence: 'low',
      comparableCount: 1,
      floodRisk: 'Very Low',
      priorTradeOfferPence: 19_000_000,
    });
    expect(facts.map((f) => [f.label, f.value, f.note, f.warn])).toEqual([
      ['How sure', 'Not very sure', 'From 1 sold home nearby', true],
      ['Price last time', '£190,000', undefined, undefined],
      ['Flood risk', 'Very Low', undefined, false],
    ]);
  });

  it('says why one could not be valued, and if trying again could help', () => {
    expect(whyNot('Unrecognised property type').again).toBe(false);
    expect(whyNot('No postcode found in opportunity name').again).toBe(false);
    expect(
      whyNot(
        'No valuation for a flat at DA1 1AA: no same-type sold comparables were found (tried a, b).'
      )
    ).toEqual({
      why: 'No homes like it have sold nearby, so there is nothing to go on.',
      again: false,
    });
    expect(
      whyNot(
        'No valuation for a flat at DA1 1AA: the Land Registry feeds were unreachable (tried a).'
      ).again
    ).toBe(true);
    expect(whyNot('fetch failed').again).toBe(true);
    expect(whyNot(null).again).toBe(true);
  });

  it('says how long a list takes', () => {
    expect([1, 3, 4, 20, 240, 400].map(timeToValue)).toEqual([
      'under a minute',
      'under a minute',
      'about 2 minutes',
      'about 7 minutes',
      'about 80 minutes',
      'about 2 hours',
    ]);
  });
});
