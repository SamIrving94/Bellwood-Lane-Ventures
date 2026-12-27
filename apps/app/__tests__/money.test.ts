import { describe, expect, it } from 'vitest';
import {
  aboutPounds,
  penceFrom,
  pounds,
  poundsOr,
  poundsText,
  roughly,
} from '../lib/money';

describe('money on screen', () => {
  it('is whole pounds with commas', () => {
    expect(pounds(24_500_000)).toBe('£245,000');
    expect(poundsOr(null)).toBe('Not set');
    expect(poundsOr(0)).toBe('£0');
    expect(poundsText(24_500_000)).toBe('245,000');
    expect(poundsText(null)).toBe('');
  });
});

describe('one of our own estimates', () => {
  it('is only as sharp as it can be', () => {
    expect(aboutPounds(43_844_700)).toBe('£438,000');
    expect(aboutPounds(-2_102_200)).toBe('-£21,000');
    expect(aboutPounds(348_260)).toBe('£3,500');
    expect(aboutPounds(0)).toBe('£0');
  });

  it('can be rounded down, for the most we could pay', () => {
    expect(roughly(31_299_900, Math.floor)).toBe(31_200_000);
  });
});

describe('money somebody typed', () => {
  it('reads every way a person writes an amount', () => {
    for (const typed of ['245000', '£245,000', ' 245 000 ', '245k', '245K']) {
      expect(penceFrom(typed)).toBe(24_500_000);
    }
    expect(penceFrom('1.2m')).toBe(120_000_000);
    expect(penceFrom('99.50')).toBe(9950);
    expect(penceFrom('0')).toBe(0);
  });

  it('never turns a slip into nought', () => {
    for (const typed of ['', '  ', 'about 200', '-5', '1.2.3', '200kk']) {
      expect(penceFrom(typed)).toBeNull();
    }
  });
});
