import { stripQuotedHistory } from '@repo/google/src/gmail-message';

/**
 * The words of one email, ready to show. Pure: no database or env, so it is
 * unit-tested (inbox-thread.test.ts). How messages join up into one thread is
 * in seller-thread-items.ts.
 *
 * The rule: show the words someone wrote THIS time. A reply carries every
 * earlier email under it, so two replies meant scrolling past our own email
 * three times to find two lines (founder, 22 Dec 2026). Nothing is thrown
 * away: the hidden part is one tap from the message it came with.
 */

/** Runs of spaces and blank lines that mail clients leave behind. */
export const tidyBody = (body: string): string =>
  body
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/^ | $/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** The new words, and the whole email when something was left out. */
export const splitBody = (
  body: string
): { text: string; full: string | null } => {
  const reply = stripQuotedHistory(body.replace(/\r\n?/g, '\n'));
  return reply === null
    ? { text: tidyBody(body), full: null }
    : { text: tidyBody(reply), full: tidyBody(body) };
};

/** One line for a list row. */
export const previewLine = (body: string | null, max = 160): string =>
  splitBody(body ?? '')
    .text.replace(/\s+/g, ' ')
    .slice(0, max);

const LAST_BIT = /[\s,;:]+\S*$/;

/** Cut between two words, so nobody has to guess the end of one. */
export const cutShort = (line: string, max: number): string =>
  line.length > max ? `${line.slice(0, max + 1).replace(LAST_BIT, '')}…` : line;

export const bareSubject = (subject: string): string =>
  subject
    .replace(/^(\s*(re|fwd?):\s*)+/i, '')
    .trim()
    .toLowerCase();
