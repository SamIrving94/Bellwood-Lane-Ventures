/**
 * Why a text did not arrive, in words. Twilio answers with a number and a
 * sentence for programmers; this keeps the few a person can do something
 * about. Pure, and tested (__tests__/text-trouble.test.ts).
 */

const CODE = /\b(\d{5})\b/;

/** https://www.twilio.com/docs/api/errors */
const WORDS: Record<string, string> = {
  '21211': 'That is not a number we can text.',
  '21610': 'They said STOP, so it was not sent.',
  '21612': 'That number cannot get our texts.',
  '21614': 'That number cannot get texts. It may be a landline.',
  '30003': 'Their phone is off, or has no signal.',
  '30004': 'Their phone or network blocked it.',
  '30005': 'That number is not in use.',
  '30006': 'It is a landline, or cannot be reached.',
  '30007': 'The phone network took it for junk.',
};

/** Not our own words: a machine talking to a machine. */
const MACHINE = /^Twilio|fetch failed|ECONN|ENOTFOUND|timed? ?out|aborted/i;

export function textTrouble(error: string | null): string | null {
  if (!error) {
    return null;
  }
  const known = WORDS[CODE.exec(error)?.[1] ?? ''];
  if (known) {
    return known;
  }
  return MACHINE.test(error) ? 'The text service did not take it.' : error;
}
