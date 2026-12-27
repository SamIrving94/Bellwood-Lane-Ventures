import type {
  InvestorPackStatus,
  SourcingFeeStatus,
} from '@repo/database/generated/client';
import { pounds } from './money';
import { houseWords } from './scout-words';
import { shortDay, ukOn } from './uk-time';

/**
 * What is out with investors, in plain words. Pure, and tested
 * (__tests__/investor-words.test.ts). Never the seller's name or number: this
 * is the page you might turn round and show somebody.
 */

export type Pack = {
  status: InvestorPackStatus;
  closesAt: Date | null;
  pricePence: number;
  feePence: number;
  sentCount: number;
  viewCount: number;
};

const people = (n: number) => (n === 1 ? '1 person' : `${n} people`);
export const times = (n: number) =>
  n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;

/** How a pack stands: "Out until 8 Jan". */
export function packState(p: Pack, now: Date): string {
  if (p.status === 'draft') {
    return 'Not sent yet';
  }
  if (p.status !== 'live' || (p.closesAt && p.closesAt < now)) {
    return 'Closed';
  }
  return p.closesAt ? `Out until ${shortDay(p.closesAt, now)}` : 'Out now';
}

/** "£210,000, and £10,000 of it is ours. Sent to 4 people, opened 12 times." */
export const packLine = (p: Pack): string =>
  [
    `${pounds(p.pricePence)}, and ${pounds(p.feePence)} of it is ours`,
    p.sentCount > 0 &&
      `Sent to ${people(p.sentCount)}, ${p.viewCount > 0 ? `opened ${times(p.viewCount)}` : 'not opened yet'}`,
  ]
    .filter(Boolean)
    .join('. ');

export const interested = (n: number): string | null =>
  n > 0 ? `${people(n)} interested` : null;

/** "3 bed terraced house", or just "Home" when that is all we know. */
export function homeKind(type: string, beds: number | null): string {
  const kind = houseWords(type) || 'home';
  const words = beds ? `${beds} bed ${kind}` : kind;
  return words.replace(/^./, (c) => c.toUpperCase());
}

const FEE_WORDS: Record<SourcingFeeStatus, string | null> = {
  none: null,
  proposed: 'asked for',
  agreed: 'agreed',
  invoiced: 'invoice sent',
  paid: 'paid',
};

/** "Our fee: £5,000, invoice sent". Null when nobody has talked about one. */
export function feeLine(
  status: SourcingFeeStatus,
  pence: number | null
): string | null {
  const words = FEE_WORDS[status];
  return words && `Our fee: ${pence ? `${pounds(pence)}, ` : ''}${words}`;
}

type Fees = {
  sourcingFeeStatus: SourcingFeeStatus;
  sourcingFeePence: number | null;
}[];

/** What the homes we passed on have earned us, and what is still to come. */
export function feeTotals(deals: Fees) {
  const of = (...at: SourcingFeeStatus[]) =>
    deals
      .filter((d) => at.includes(d.sourcingFeeStatus))
      .reduce((sum, d) => sum + (d.sourcingFeePence ?? 0), 0);
  return {
    paid: of('paid'),
    owed: of('agreed', 'invoiced'),
    asked: of('proposed'),
  };
}

/** How often a link has been opened. */
export const seenWords = (
  count: number,
  last: Date | null,
  now: Date
): string =>
  count === 0
    ? 'Not opened yet'
    : `Opened ${times(count)}${last ? `, last ${ukOn(last, now)}` : ''}`;
