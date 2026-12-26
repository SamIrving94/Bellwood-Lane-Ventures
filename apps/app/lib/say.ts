/**
 * An error whose words are for the person who tapped: "Add a reason first."
 *
 * Next hides the message of anything thrown on the server once the app is
 * built, so every plain Error reached the phone as a paragraph about
 * "production builds" and "a digest property". The digest is the one part
 * that gets through, so the words travel in it.
 */

const MARK = 'say:';

export class Say extends Error {
  readonly digest: string;
  constructor(words: string) {
    super(words);
    this.digest = `${MARK}${words}`;
  }
}

/** Our own words from a failed save. Null for anything else that broke. */
export function saidBy(err: unknown): string | null {
  const digest = (err as { digest?: unknown } | null)?.digest;
  return typeof digest === 'string' && digest.startsWith(MARK)
    ? digest.slice(MARK.length)
    : null;
}
