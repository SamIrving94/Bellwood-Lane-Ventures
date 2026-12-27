import { describe, expect, it } from 'vitest';
import { type BoughtHome, bookTotals, homeBack, putIn } from '../lib/book';

const home = (over: Partial<BoughtHome>): BoughtHome => ({
  acquisitionPricePence: 100_000_00,
  refurbCostPence: null,
  legalFeesPence: null,
  otherCostsPence: null,
  exitPricePence: null,
  exitedAt: null,
  realisedProfitPence: null,
  ...over,
});
const SOLD = { exitPricePence: 150_000_00, exitedAt: new Date('2026-08-01') };

describe('the homes we bought', () => {
  it('counts every cost as money put in', () => {
    const h = home({
      refurbCostPence: 20_000_00,
      legalFeesPence: 3_000_00,
      otherCostsPence: 2_000_00,
    });
    expect(putIn(h)).toBe(125_000_00);
    // Not sold, so it has made nothing yet.
    expect(homeBack(h)).toBeNull();
  });

  it('counts profit on sold homes only, and money tied up on the rest', () => {
    const won = home({ ...SOLD, realisedProfitPence: 50_000_00 });
    const lost = home({ ...SOLD, realisedProfitPence: -10_000_00 });
    const held = home({ refurbCostPence: 5_000_00 });
    // Sold, but nobody wrote down what for.
    const half = home({ exitedAt: new Date('2026-09-01') });
    expect(homeBack(won)).toBe(50);
    expect(bookTotals([won, lost, held, half])).toEqual({
      sold: 2,
      held: 2,
      profit: 40_000_00,
      back: 20,
      wins: 1,
      tiedUp: 205_000_00,
    });
  });

  it('says nothing about a return when nothing is sold', () => {
    expect(bookTotals([]).back).toBeNull();
  });
});
