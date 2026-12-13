import { describe, expect, it } from 'vitest';
import {
  OWN_SALE_WEIGHT_OLD,
  OWN_SALE_WEIGHT_RECENT,
  blendOwnSale,
} from '../own-sale-blend';

const asOf = new Date('2026-12-13T00:00:00Z');
const blend = (
  ownSale: { price: number; date: string } | null,
  ratio: number | null,
  compEstimate = 400_000
) =>
  blendOwnSale({
    compEstimate,
    ownSale,
    hpiMove: ratio === null ? null : { ratio },
    asOf,
  });

describe('blendOwnSale', () => {
  it("blends a recent sale at today's prices, 60/40 toward the sale", () => {
    // £250k in 2021 × 1.2 = £300k today. 400k × 0.4 + 300k × 0.6 = 340k.
    const r = blend({ price: 250_000, date: '2021-06-01' }, 1.2);
    expect(r?.weight).toBe(OWN_SALE_WEIGHT_RECENT);
    expect(r?.indexedPrice).toBe(300_000);
    expect(r?.pointEstimate).toBe(340_000);
    expect(r?.compEstimate).toBe(400_000);
    expect(r?.yearsSinceSale).toBeCloseTo(5.5, 1);
  });

  it('gives an old sale (12+ years) the smaller weight', () => {
    // £150k in 2005 × 2.4 = £360k. 400k × 0.7 + 360k × 0.3 = 388k.
    const r = blend({ price: 150_000, date: '2005-03-01' }, 2.4);
    expect(r?.weight).toBe(OWN_SALE_WEIGHT_OLD);
    expect(r?.pointEstimate).toBe(388_000);
  });

  it('never uses an un-indexed sale', () => {
    expect(blend({ price: 250_000, date: '2021-06-01' }, null)).toBeNull();
  });

  it('ignores a sale under six months old (a flip or the same sale)', () => {
    expect(blend({ price: 250_000, date: '2026-09-01' }, 1)).toBeNull();
  });

  it('ignores a token price, a sale before the index, and a bad date', () => {
    expect(blend({ price: 5_000, date: '2015-01-01' }, 1.5)).toBeNull();
    expect(blend({ price: 60_000, date: '1990-01-01' }, 4)).toBeNull();
    expect(blend({ price: 250_000, date: 'not a date' }, 1.2)).toBeNull();
  });

  it('never values on its own: no comp figure, no blend', () => {
    expect(blend({ price: 250_000, date: '2021-06-01' }, 1.2, 0)).toBeNull();
    expect(blend(null, 1.2)).toBeNull();
  });
});
