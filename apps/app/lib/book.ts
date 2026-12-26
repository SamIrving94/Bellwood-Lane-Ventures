/**
 * The homes we bought, and what we made. A home is on the list as soon as
 * what we paid for it is written down. Pure, and tested (book.test.ts).
 */

export type BoughtHome = {
  acquisitionPricePence: number | null;
  refurbCostPence: number | null;
  legalFeesPence: number | null;
  otherCostsPence: number | null;
  exitPricePence: number | null;
  exitedAt: Date | null;
  realisedProfitPence: number | null;
};

/** Everything we have put into it: the price, the works, the fees. */
export const putIn = (h: BoughtHome): number =>
  (h.acquisitionPricePence ?? 0) +
  (h.refurbCostPence ?? 0) +
  (h.legalFeesPence ?? 0) +
  (h.otherCostsPence ?? 0);

export const isSold = (h: BoughtHome): boolean =>
  h.exitedAt !== null && h.exitPricePence !== null;

/** What came back on what went in, in percent. Null when nothing went in. */
const back = (profit: number, spent: number): number | null =>
  spent > 0 ? (profit / spent) * 100 : null;

export const homeBack = (h: BoughtHome): number | null =>
  isSold(h) && h.realisedProfitPence !== null
    ? back(h.realisedProfitPence, putIn(h))
    : null;

const sum = <T>(list: T[], of: (item: T) => number) =>
  list.reduce((total, item) => total + of(item), 0);

export function bookTotals(homes: BoughtHome[]) {
  const sold = homes.filter(isSold);
  const held = homes.filter((h) => !isSold(h));
  const profit = sum(sold, (h) => h.realisedProfitPence ?? 0);
  return {
    sold: sold.length,
    held: held.length,
    /** Only homes that are sold: the rest have made nothing yet. */
    profit,
    back: back(profit, sum(sold, putIn)),
    wins: sold.filter((h) => (h.realisedProfitPence ?? 0) > 0).length,
    /** Money that is in homes we still own. */
    tiedUp: sum(held, putIn),
  };
}
