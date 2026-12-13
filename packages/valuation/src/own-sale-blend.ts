/**
 * The home's own last sale, as evidence (own-sale-blend.ts).
 *
 * Founder ask (13 Dec 2026): find where the valuation goes wrong and fix it.
 * The comps can only see the half mile around a home. They cannot see that
 * it is an ex-council flat on an estate, or the small flat in a block of
 * larger ones. The home's OWN last sale can: it was paid for that home.
 *
 * So when the home has sold before, that price, moved to today's prices by
 * the local UK HPI for its type, is blended with the comp figure:
 *
 *   sold under OWN_SALE_RECENT_YEARS ago → own sale carries OWN_SALE_WEIGHT_RECENT
 *   sold longer ago                       → own sale carries OWN_SALE_WEIGHT_OLD
 *
 * Measured first (scripts/avm-holdout.mts, variant `ownSale`): weights chosen
 * on 610 separate May–Jul 2026 sales, then checked once on the hold-out's
 * own 208. Median error 13.8% → 9.7% (bootstrap −4.0 pts, 95% range −7.4
 * to −0.7); flats 19.7% → 12.0%; houses 9.9% → 7.0%. 178 of the 208 had an
 * earlier sale; 59 moved more than 10 points closer, 6 more than 10 further.
 *
 * Rules:
 *   - Only a sale the strict `sameHome` match found (never a neighbour), at
 *     least OWN_SALE_MIN_MONTHS old (a resale within months is a flip or a
 *     correction, not a guide), at least OWN_SALE_MIN_PRICE.
 *   - Only when the local HPI move is known. An un-indexed old price is not
 *     evidence of today's value, so no index, no blend.
 *   - It never values on its own: it only moves a figure the comps already
 *     produced. The AVM still throws InsufficientEvidenceError with no comps.
 *
 * Pure module, money in POUNDS like the rest of the AVM.
 */

/** A sale this recent or newer carries the larger weight. */
export const OWN_SALE_RECENT_YEARS = 12;
export const OWN_SALE_WEIGHT_RECENT = 0.6;
export const OWN_SALE_WEIGHT_OLD = 0.3;
/** A sale newer than this is not used (flip, correction, same sale). */
export const OWN_SALE_MIN_MONTHS = 6;
/** Below this the "sale" is a share, a garage or a transfer, not the home. */
export const OWN_SALE_MIN_PRICE = 20_000;
/**
 * How far back the home's sale is looked up. The UK HPI starts in Jan 1995,
 * so an older sale cannot be indexed anyway.
 */
export const OWN_SALE_LOOKBACK_YEARS = 31;

export interface OwnSaleBlend {
  /** What the comps alone said. */
  compEstimate: number;
  /** The own sale moved to today's prices. */
  indexedPrice: number;
  salePrice: number;
  saleDate: string;
  yearsSinceSale: number;
  /** Share of the final figure the own sale carries. */
  weight: number;
  /** The blended figure. */
  pointEstimate: number;
}

const DAY_MS = 86_400_000;

/**
 * Blend the comp figure with the home's own indexed sale, or return null
 * when the rules above say the sale is not evidence.
 */
export function blendOwnSale(input: {
  compEstimate: number;
  ownSale: { price: number; date: string } | null | undefined;
  hpiMove: { ratio: number } | null | undefined;
  asOf: Date;
}): OwnSaleBlend | null {
  const { compEstimate, ownSale, hpiMove, asOf } = input;
  if (!(ownSale && hpiMove)) {
    return null;
  }
  if (!(Number.isFinite(compEstimate) && compEstimate > 0)) {
    return null;
  }
  if (!(ownSale.price >= OWN_SALE_MIN_PRICE)) {
    return null;
  }
  if (!(Number.isFinite(hpiMove.ratio) && hpiMove.ratio > 0)) {
    return null;
  }
  const sold = new Date(ownSale.date);
  if (Number.isNaN(sold.getTime())) {
    return null;
  }
  const years = (asOf.getTime() - sold.getTime()) / (365.25 * DAY_MS);
  if (years * 12 < OWN_SALE_MIN_MONTHS || years > OWN_SALE_LOOKBACK_YEARS) {
    return null;
  }
  const indexedPrice = ownSale.price * hpiMove.ratio;
  const weight =
    years < OWN_SALE_RECENT_YEARS
      ? OWN_SALE_WEIGHT_RECENT
      : OWN_SALE_WEIGHT_OLD;
  return {
    compEstimate,
    indexedPrice: Math.round(indexedPrice),
    salePrice: ownSale.price,
    saleDate: ownSale.date,
    yearsSinceSale: Math.round(years * 10) / 10,
    weight,
    pointEstimate: Math.round(
      compEstimate * (1 - weight) + indexedPrice * weight
    ),
  };
}
