/**
 * Names that are nearly right. Somebody hears "Stewart" on the phone and the
 * form said "Stuart", or a letter slips. Used by Find once nothing matches as
 * it was typed, so a guess never stands beside the real thing. Pure.
 */

const MARKS = /\p{M}/gu;
const BREAKS = /[^\p{L}\d]+/u;

/** "O'Brién, 14 Elm Rd" → ["o", "brien", "14", "elm", "rd"]. */
export const wordsOf = (text: string): string[] =>
  text
    .normalize('NFD')
    .replace(MARKS, '')
    .toLowerCase()
    .split(BREAKS)
    .filter(Boolean);

/** One way to write each sound, so "Kathryn" is close to "Catherine". */
const SOUNDS: [RegExp, string][] = [
  [/ph/g, 'f'],
  [/c(?=[eiy])/g, 's'],
  [/ck|[cq]/g, 'k'],
  [/z/g, 's'],
  [/y/g, 'i'],
  [/(\p{L})\1+/gu, '$1'],
];

const sound = (word: string): string =>
  SOUNDS.reduce((text, [from, to]) => text.replace(from, to), word);

/** Letters to add, drop, change or swap to turn one into the other. */
function slips(a: string, b: string): number {
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(
        last[j] + 1,
        row[j - 1] + 1,
        last[j - 1] + (same ? 0 : 1)
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], before[j - 2] + 1);
      }
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

const SHORT = 4;
const LONG = 6;
/** A short word with a letter wrong is another word. */
const allowed = ({ length }: string): number => {
  if (length < SHORT) {
    return 0;
  }
  return length < LONG ? 1 : 2;
};

const HAS_DIGIT = /\d/;

/** They may still be typing, so the start of a longer word counts as well. */
function slipsInWord(typed: string, word: string): number {
  if (word.startsWith(typed)) {
    return 0;
  }
  if (HAS_DIGIT.test(typed)) {
    return Number.POSITIVE_INFINITY;
  }
  const starts = [-1, 0, 1].map((more) => word.slice(0, typed.length + more));
  return Math.min(
    ...[word, ...starts].flatMap((w) => [
      slips(typed, w),
      slips(sound(typed), sound(w)),
    ])
  );
}

/**
 * How far off the words are, all together. Null when one of them is not near
 * anything.
 */
export function howNear(typed: string[], words: string[]): number | null {
  let sum = 0;
  for (const word of typed) {
    const best = Math.min(...words.map((w) => slipsInWord(word, w)));
    if (best > allowed(word)) {
      return null;
    }
    sum += best;
  }
  return typed.length > 0 ? sum : null;
}
