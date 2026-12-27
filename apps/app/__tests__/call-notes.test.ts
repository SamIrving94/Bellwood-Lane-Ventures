import {
  type CallNotesRead,
  callNotesPrompt,
  checkCallNotes,
} from '@/lib/call-notes';
import { NO_SELLER } from '@/lib/seller-form';
import { describe, expect, it } from 'vitest';

const NOW = new Date('2027-01-05T15:00:00Z'); // a Tuesday
const SAID =
  "Spoke to Jo. It's their mum's house, three bed terrace, 4 Sample Street in Maidstone, M E 14 one double A. They're hoping for two hundred and ten grand. Call them back Thursday at two.";

const read = (over: Partial<CallNotesRead> = {}): CallNotesRead => ({
  note: 'It was their mum’s home.',
  outcome: 'spoke',
  details: {
    name: null,
    address: null,
    postcode: null,
    propertyType: null,
    bedrooms: null,
    sellerType: null,
    asking: null,
  },
  next: null,
  ...over,
});
const details = (some: Partial<CallNotesRead['details']>) =>
  read({ details: { ...read().details, ...some } });
const fills = (some: Partial<CallNotesRead['details']>, saved = NO_SELLER) =>
  checkCallNotes(details(some), SAID, saved, NOW).fills;

describe('what a spoken note may fill in', () => {
  it('fills in what was said, as the boxes write it', () => {
    const got = fills({
      postcode: { value: 'me141aa', quote: 'M E 14 one double A' },
      propertyType: { value: 'terraced', quote: 'three bed terrace' },
      bedrooms: { value: '3', quote: 'three bed terrace' },
      sellerType: { value: 'probate', quote: "It's their mum's house" },
      asking: { value: '210000', quote: 'two hundred and ten grand' },
    });
    expect(got.map((f) => [f.label, f.shown, f.was])).toEqual([
      ['Postcode', 'ME14 1AA', null],
      ['Kind of home', 'Terraced house', null],
      ['Bedrooms', '3', null],
      ['Why they are selling', 'Inherited home', null],
      ['Hoping for', '£210,000', null],
    ]);
  });

  it('drops a detail nobody said', () => {
    expect(fills({ name: { value: 'Jo Bloggs', quote: 'Jo Bloggs' } })).toEqual(
      []
    );
  });

  it('drops what cannot be right', () => {
    expect(
      fills({
        postcode: { value: 'ZZZ', quote: 'M E 14 one double A' },
        bedrooms: { value: 'three', quote: 'three bed terrace' },
        sellerType: { value: 'divorce', quote: "It's their mum's house" },
        propertyType: { value: 'castle', quote: 'three bed terrace' },
      })
    ).toEqual([]);
  });

  it('says what is there now, and leaves out what is the same', () => {
    const saved = { ...NO_SELLER, bedrooms: '2', propertyType: 'terraced' };
    const got = fills(
      {
        propertyType: { value: 'terraced', quote: 'three bed terrace' },
        bedrooms: { value: '3', quote: 'three bed terrace' },
      },
      saved
    );
    expect(got).toEqual([
      {
        field: 'bedrooms',
        label: 'Bedrooms',
        value: '3',
        shown: '3',
        was: '2',
      },
    ]);
  });
});

describe('the next step in a spoken note', () => {
  const next = (over: object, base = {}) =>
    checkCallNotes(
      read({
        next: {
          day: '2027-01-07',
          time: '14:00',
          what: 'Call',
          quote: 'back Thursday at two',
          ...over,
        },
        ...base,
      }),
      SAID,
      NO_SELLER,
      NOW
    ).next;

  it('is the day and time they said', () => {
    expect(next({})).toEqual({
      at: '2027-01-07T14:00:00.000Z',
      note: 'Call',
      timeSaid: true,
    });
  });

  it('is ten o’clock, and says so, when no time was said', () => {
    expect(next({ time: null })).toMatchObject({
      at: '2027-01-07T10:00:00.000Z',
      timeSaid: false,
    });
  });

  it('is nothing when it was not said, is past, or is no real day', () => {
    expect(next({ quote: 'next Monday' })).toBeNull();
    expect(next({ day: '2027-01-04' })).toBeNull();
    expect(next({ day: '2027-02-31' })).toBeNull();
    expect(next({ day: '2029-01-04' })).toBeNull();
    expect(next({}, { outcome: 'no_answer' })).toBeNull();
  });
});

describe('what the model is sent', () => {
  it('has the days written out, and only what was said', () => {
    const { user } = callNotesPrompt(SAID, NOW);
    expect(user).toContain('Tuesday 2027-01-05 (today)');
    expect(user).toContain('Thursday 2027-01-07');
    expect(user.endsWith(SAID)).toBe(true);
  });
});
