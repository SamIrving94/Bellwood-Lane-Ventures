import { describe, expect, it } from 'vitest';
import { penceFrom, pounds, poundsOr, poundsText } from '../lib/money';

describe('money on screen', () => {
  it('is whole pounds with commas', () => {
    expect(pounds(24_500_000)).toBe('£245,000');
    expect(poundsOr(null)).toBe('Not set');
    expect(poundsOr(0)).toBe('£0');
    expect(poundsText(24_500_000)).toBe('245,000');
    expect(poundsText(null)).toBe('');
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
