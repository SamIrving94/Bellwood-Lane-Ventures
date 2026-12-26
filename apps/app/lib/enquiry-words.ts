import type { DealUpdateKind } from '@repo/database/generated/client';
import { plainReason } from './scout-worth';

/**
 * One enquiry in plain words: what is said to a seller when something
 * changes, and what the app's own estimate was made of. Pure, and tested
 * (__tests__/enquiry-words.test.ts).
 */

/**
 * What goes on their tracking page and in their email. The page shows a
 * person the same words before they send them, so the two cannot differ.
 */
export const TOLD = {
  yes: {
    kind: 'offer_accepted',
    title: 'Cash offer accepted by Kept',
    detail:
      "We've confirmed acceptance. Solicitors will be instructed within 24 hours and you'll see the next update here.",
  },
  no: {
    kind: 'offer_declined',
    title: 'Offer not progressing',
    detail:
      'After review we have decided not to proceed. We will follow up by email with the reason. No fees, no obligation.',
  },
} as const satisfies Record<
  string,
  { kind: DealUpdateKind; title: string; detail: string }
>;

/** "Jo", "Jo and Hartley Homes", "Jo, Hartley Homes and us". */
export const listOf = (names: string[]): string =>
  names.length < 2
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

const SURE_ENOUGH = 0.75;
const HALF_SURE = 0.5;

/** The engine scores itself from 0 to 1. */
export function howSure(score: number): string {
  if (score >= SURE_ENOUGH) {
    return 'Fairly sure';
  }
  return score >= HALF_SURE ? 'Some doubt' : 'Not very sure';
}

const CERTAINTY: Record<string, string> = {
  high: 'and it is fairly sure',
  medium: 'with some doubt',
  low: 'but that is a rough guess',
};

type Rule = [RegExp, (...found: string[]) => string];

/** The engine's lines (packages/instant-offer), said plainly. */
const REASONS: Rule[] = [
  [
    /^(\d+) comparable sales in (.+?) \(last 24 months\) via .+$/,
    (count, place) =>
      `${count} ${count === '1' ? 'home' : 'homes'} sold in ${place} in the last two years.`,
  ],
  [
    /^AVM point estimate (£[\d,]+) \((\w+) confidence\)$/,
    (figure, level) =>
      `It says the home is worth ${figure}${CERTAINTY[level] ? `, ${CERTAINTY[level]}` : ''}.`,
  ],
  [
    /^Base acquisition margin for .+: (\d+)%$/,
    (margin) => `We start by taking off ${margin}%.`,
  ],
  [
    /^EPC rating ([A-G]) \(([+-])([\d.]+)%\)$/,
    (rating, sign, share) =>
      Number(share) === 0
        ? `Energy rating ${rating}: no change.`
        : `Energy rating ${rating}: ${sign === '+' ? 'adds' : 'takes off'} ${Number(share)}%.`,
  ],
  [
    /^Remaining lease not supplied . (\d+) years assumed.*$/,
    (years) =>
      `Nobody has told us how long the lease is, so it guessed ${years} years.`,
  ],
  [
    /^Offer below 60% of AVM.*$/,
    () =>
      'The offer is under 60% of what the home is worth. A person must check it.',
  ],
  [
    /^Limited comparable evidence.*$/,
    () => 'Too few homes like it have sold. A person must check it.',
  ],
  [
    /^Problem property\b.*$/,
    () =>
      'They say the home has a problem, such as knotweed, its lease or its structure.',
  ],
  [/^Urgency <14 days.*$/, () => 'They want it done inside two weeks.'],
  [
    /^(.+): ([+-])([\d.]+)%$/,
    (what, sign, share) =>
      `${what}: ${sign === '+' ? 'adds' : 'takes off'} ${Number(share)}%.`,
  ],
];

const WARNING = /^⚠\s*(?:Second check:\s*)?/;

export type Reason = { words: string; warn: boolean };

export function enquiryReason(line: string): Reason {
  const warn = line.startsWith('⚠');
  const said = line.replace(WARNING, '');
  for (const [shape, words] of REASONS) {
    const found = shape.exec(said);
    if (found) {
      return { words: words(...found.slice(1)), warn };
    }
  }
  return { words: plainReason(said), warn };
}
