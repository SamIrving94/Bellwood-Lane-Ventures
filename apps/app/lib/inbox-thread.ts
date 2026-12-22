import { stripQuotedHistory } from '@repo/google/src/gmail-message';

/**
 * Display shaping for one Inbox conversation. Pure: no database or env, so
 * it is unit-tested (inbox-thread.test.ts).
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
export const previewLine = (body: string | null): string =>
  splitBody(body ?? '')
    .text.replace(/\s+/g, ' ')
    .slice(0, 160);

const bareSubject = (subject: string) =>
  subject
    .replace(/^(\s*(re|fwd?):\s*)+/i, '')
    .trim()
    .toLowerCase();

export type ThreadRowInput = {
  id: string;
  direction: 'inbound' | 'outbound';
  subject: string;
  textBody: string | null;
  sentBy: string | null;
};

export type ThreadItem<T extends ThreadRowInput> = {
  row: T;
  /** Null when no plain-text copy was kept. */
  text: string | null;
  /** The whole email, when `text` is only the new part. */
  full: string | null;
  /** Null when it is the same subject as the message above. */
  subject: string | null;
  /**
   * One of our set emails (nobody typed it in the Inbox): shown as its
   * subject line, opened with a tap.
   */
  folded: boolean;
};

export function toThreadItems<T extends ThreadRowInput>(
  rows: T[]
): ThreadItem<T>[] {
  return rows.map((row, i) => {
    const previous = rows[i - 1];
    const folded = row.direction === 'outbound' && row.sentBy === null;
    const sameSubject =
      previous !== undefined &&
      bareSubject(previous.subject) === bareSubject(row.subject);
    const body = row.textBody ? splitBody(row.textBody) : null;
    return {
      row,
      text: body?.text || null,
      full: body?.full ?? null,
      // A folded email IS its subject line, so it always keeps it.
      subject: sameSubject && !folded ? null : row.subject,
      folded,
    };
  });
}
