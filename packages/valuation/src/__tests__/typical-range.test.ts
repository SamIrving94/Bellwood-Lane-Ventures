import { describe, expect, it } from 'vitest';
import { typicalRange, typicalRangeKind } from '../typical-range';

describe('typicalRange — the honest range for the founders', () => {
  it('picks the kind of home by type and the age of its own sale', () => {
    const k = (propertyType: 'flat' | 'terraced', years: number | null) =>
      typicalRangeKind({
        propertyType,
        ownSaleBlend: years === null ? null : { yearsSinceSale: years },
      });
    expect(k('terraced', 4)).toBe('house_recent_sale');
    expect(k('terraced', 20)).toBe('house_old_sale');
    expect(k('terraced', null)).toBe('house_no_sale');
    expect(k('flat', 11.9)).toBe('flat_recent_sale');
    expect(k('flat', 12)).toBe('flat_old_sale');
    expect(k('flat', null)).toBe('flat_no_sale');
  });

  it('a house that sold recently: ±16%, measured on 171 sales', () => {
    const r = typicalRange({
      pointEstimate: 300_000,
      propertyType: 'semi-detached',
      ownSaleBlend: { yearsSinceSale: 3 },
    });
    expect(r).toMatchObject({
      withinPct: 16,
      low: 252_000,
      high: 348_000,
      sales: 171,
    });
  });

  it('a flat with no usable sale is the widest: ±49%', () => {
    const r = typicalRange({
      pointEstimate: 200_000,
      propertyType: 'flat',
      ownSaleBlend: null,
    });
    expect(r).toMatchObject({ withinPct: 49, low: 102_000, high: 298_000 });
  });

  it('no figure, no range', () => {
    expect(
      typicalRange({
        pointEstimate: 0,
        propertyType: 'flat',
        ownSaleBlend: null,
      })
    ).toBeNull();
  });
});
