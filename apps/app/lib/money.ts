/**
 * Money is stored in pence. This is how it is written on screen and read
 * back out of a box somebody typed in. Pure, and tested
 * (__tests__/money.test.ts).
 */

const WHOLE = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  maximumFractionDigits: 0,
});

const NUMBER = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });

/** "£245,000". */
export const pounds = (pence: number): string => WHOLE.format(pence / 100);

const POUND = 100;
const BIG = 10_000 * POUND;

/**
 * One of our own estimates, as sharp as it can honestly be. Nobody knows what
 * a home is worth to the pound, and fewer digits are quicker to read. For what
 * was asked, offered or paid, use `pounds`.
 */
export const roughly = (pence: number, round = Math.round): number => {
  const step = (Math.abs(pence) < BIG ? 100 : 1000) * POUND;
  return round(pence / step) * step;
};

/** The same, written: "£438,000". */
export const aboutPounds = (pence: number): string => pounds(roughly(pence));

/** The same, or a dash of words when there is no figure. */
export const poundsOr = (
  pence: number | null | undefined,
  otherwise = 'Not set'
): string =>
  pence === null || pence === undefined ? otherwise : pounds(pence);

/** What goes in a box to be changed: "245,000", or empty. */
export const poundsText = (pence: number | null | undefined): string =>
  pence === null || pence === undefined ? '' : NUMBER.format(pence / 100);

const NOISE = /[£,\s]/g;
const AMOUNT = /^(\d+(?:\.\d+)?)(k|m)?$/i;

/**
 * What somebody typed, in pence: "245000", "£245,000", "245k". Null when it
 * is empty or not an amount, so a slip is never stored as nought.
 */
export function penceFrom(text: string): number | null {
  const match = AMOUNT.exec(text.replace(NOISE, ''));
  if (!match) {
    return null;
  }
  const times = { k: 1000, m: 1_000_000 }[match[2]?.toLowerCase() ?? ''] ?? 1;
  return Math.round(Number(match[1]) * times * 100);
}
