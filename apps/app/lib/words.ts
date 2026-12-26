/** Small things about how words sit on a line. Pure, tested (words.test.ts). */

/** "4 days late" does not leave its 4 at the end of a line. */
export const together = (text: string): string =>
  text.replace(/(\d) (?=[a-z])/g, '$1\u00a0').replace(/sq ft/g, 'sq\u00a0ft');

const SHOUTED = /^[^a-z]*[A-Z]{3}[^a-z]*$/;
const SMALL_WORDS = new Set(
  'a and at by de in la le of on the to under upon with'.split(' ')
);

const calmWord = (word: string, first: boolean): string => {
  // A house number or a postcode is right as it is.
  if (/\d/.test(word)) {
    return word;
  }
  const small = word.toLowerCase();
  return !first && SMALL_WORDS.has(small)
    ? small
    : small.replace(/^\P{L}*\p{L}('\p{L}(?=\p{L}))?/u, (start) =>
        start.toUpperCase()
      );
};

/** Nothing before it but a number: the "The" of "5 The Crescent". */
const startsHere = (before: string): boolean => /(^|\d\S*)\s*$/.test(before);

/**
 * "34 NORTH GREEN, STOKE-ON-TRENT ST4 1AA" as "34 North Green, Stoke-on-Trent
 * ST4 1AA". Registers write addresses in capitals, and those are hard to read.
 * One somebody wrote with care is left alone.
 */
export const calmAddress = (address: string): string =>
  address
    // "34A, North Green": a sheet puts the number in a box of its own.
    .replace(/^(\d+[a-z]?),\s*(?=[a-z])/i, '$1 ')
    .split(',')
    .map((part) =>
      SHOUTED.test(part)
        ? part.replace(/[^\s-]+/g, (word, at: number) =>
            calmWord(word, startsHere(part.slice(0, at)))
          )
        : part
    )
    .join(',');

/** A name with a slip of the thumb in it, as "Jo Bright" and not "Jo  Bright ". */
export const oneSpaced = (text: string): string =>
  text.trim().replace(/\s+/g, ' ');

/** Could this be an email address? Two in one box is not one. */
export const isEmail = (text: string): boolean =>
  /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(text.trim());

/**
 * Every word typed is somewhere in it, in any order: "hazel mill" finds Hazel
 * on Mill Lane. Nothing typed finds everything.
 */
export const hasWords = (text: string, typed: string): boolean => {
  const all = text.toLowerCase();
  return typed
    .toLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word));
};

/** "Flat 5" or "12" says nothing without the street after it. */
const HALF_A_LINE =
  /^(\d+[a-z]?|(flat|apartment|apt|unit|room|studio)\b.{0,6})$/i;

/** "12 Mill Lane" out of a whole address: which home, in a few words. */
export const firstLine = (address: string): string => {
  const [first, ...rest] = address.split(',').map(oneSpaced).filter(Boolean);
  if (!first) {
    return 'This home';
  }
  return rest.length > 0 && HALF_A_LINE.test(first)
    ? `${first}, ${rest[0]}`
    : first;
};
