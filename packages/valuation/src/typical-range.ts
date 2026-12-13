/**
 * The honest range (typical-range.ts): "8 in 10 homes like this sell
 * within ±X% of our figure". For the founders only (founder, 13 Dec 2026:
 * "It's just for Ant and I"). Never shown to a seller: no figure goes in
 * front of a seller before viewing, and a range is a figure.
 *
 * Why it exists: the engine's own range (avmLow/avmHigh, ±3/5/8% by
 * confidence) is far too narrow. On real sales most prices land outside
 * it, so it looks surer than it is. That range still feeds the uncertainty
 * check and the offer maths, so it is left alone; this one is display.
 *
 * How X was measured: 818 real May–Jul 2026 sales in 14 districts (the
 * hold-out's 208 plus 610 design sales), each valued as of just before it
 * sold with the own-sale blend in place. X is the 80th percentile of the
 * absolute error for that kind of home. The kind is house or flat, and
 * whether the home's own earlier sale was used and how old it was,
 * because those move the error most. Rounded to whole percents.
 *
 * Limits: the hold-out models the radius method only (no PropertyData
 * bedroom filter, no external AVM), in 14 districts. Re-measure when the
 * method changes or the backtest has enough of our own appraisals.
 *
 * Pure module, money in POUNDS like the rest of the AVM.
 */
import type { PropertyType } from './base-valuation';
import { OWN_SALE_RECENT_YEARS, type OwnSaleBlend } from './own-sale-blend';

export type TypicalRangeKind =
  | 'house_recent_sale'
  | 'house_old_sale'
  | 'house_no_sale'
  | 'flat_recent_sale'
  | 'flat_old_sale'
  | 'flat_no_sale';

/** 8 in 10 sold within this share of the figure, and how many sales said so. */
export const TYPICAL_RANGE_TABLE: Record<
  TypicalRangeKind,
  { withinPct: number; sales: number; label: string }
> = {
  house_recent_sale: {
    withinPct: 16,
    sales: 171,
    label: 'houses that sold in the last 12 years',
  },
  house_old_sale: {
    withinPct: 25,
    sales: 145,
    label: 'houses last sold over 12 years ago',
  },
  house_no_sale: {
    withinPct: 40,
    sales: 80,
    label: 'houses with no earlier sale we could use',
  },
  flat_recent_sale: {
    withinPct: 22,
    sales: 244,
    label: 'flats that sold in the last 12 years',
  },
  flat_old_sale: {
    withinPct: 36,
    sales: 110,
    label: 'flats last sold over 12 years ago',
  },
  flat_no_sale: {
    withinPct: 49,
    sales: 68,
    label: 'flats with no earlier sale we could use',
  },
};

export const TYPICAL_RANGE_MEASURED_ON = '2026-12-13';

export interface TypicalRange {
  kind: TypicalRangeKind;
  /** ±X%: 8 in 10 homes like this sold within it. */
  withinPct: number;
  low: number;
  high: number;
  /** Plain words for "homes like this". */
  label: string;
  /** How many real sales the width was measured on. */
  sales: number;
  measuredOn: string;
}

export function typicalRangeKind(input: {
  propertyType: PropertyType;
  ownSaleBlend: Pick<OwnSaleBlend, 'yearsSinceSale'> | null | undefined;
}): TypicalRangeKind {
  const home = input.propertyType === 'flat' ? 'flat' : 'house';
  const blend = input.ownSaleBlend;
  if (!blend) {
    return `${home}_no_sale`;
  }
  return blend.yearsSinceSale < OWN_SALE_RECENT_YEARS
    ? `${home}_recent_sale`
    : `${home}_old_sale`;
}

export function typicalRange(input: {
  pointEstimate: number;
  propertyType: PropertyType;
  ownSaleBlend: Pick<OwnSaleBlend, 'yearsSinceSale'> | null | undefined;
}): TypicalRange | null {
  if (!(Number.isFinite(input.pointEstimate) && input.pointEstimate > 0)) {
    return null;
  }
  const kind = typicalRangeKind(input);
  const row = TYPICAL_RANGE_TABLE[kind];
  const share = row.withinPct / 100;
  return {
    kind,
    withinPct: row.withinPct,
    low: Math.round(input.pointEstimate * (1 - share)),
    high: Math.round(input.pointEstimate * (1 + share)),
    label: row.label,
    sales: row.sales,
    measuredOn: TYPICAL_RANGE_MEASURED_ON,
  };
}
