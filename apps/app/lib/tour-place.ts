/**
 * Where a tour's words go, beside the thing they are about. Pure, tested
 * (__tests__/tours.test.ts).
 */

export type Box = { top: number; left: number; width: number; height: number };
export type Size = { width: number; height: number };

/** Between the thing and the words. */
const GAP = 14;
/** Between the words and the edge of the screen. */
const EDGE = 12;
/** Light round the thing itself. */
const ROOM = 6;

const between = (n: number, least: number, most: number): number =>
  Math.max(least, Math.min(n, Math.max(least, most)));

/**
 * The hole in the dark: a little bigger than the thing, and never off the
 * screen. A tall one is cut short, so its words do not have to cover it.
 */
export function holeFor(thing: Box, words: Size, screen: Size): Box {
  const top = Math.max(thing.top - ROOM, 0);
  const left = Math.max(thing.left - ROOM, 0);
  const foot = Math.min(thing.top + thing.height + ROOM, screen.height);
  const over = top - GAP - words.height >= EDGE;
  const room = screen.height - top - words.height - GAP - EDGE;
  return {
    top,
    left,
    width: Math.min(thing.left + thing.width + ROOM, screen.width) - left,
    height: Math.min(foot - top, over ? foot - top : Math.max(room, 0)),
  };
}

/**
 * Beside it when it is in a column at the left, like the menu. Otherwise
 * under it, or over it, and at the foot of the screen when neither has room.
 */
export function wordsFor(
  hole: Box,
  words: Size,
  screen: Size
): { top: number; left: number } {
  const lowest = screen.height - words.height - EDGE;
  const furthest = screen.width - words.width - EDGE;
  const right = hole.left + hole.width;
  if (right < screen.width / 3 && right + GAP <= furthest) {
    return { top: between(hole.top, EDGE, lowest), left: right + GAP };
  }
  const left = between(hole.left, EDGE, furthest);
  const under = hole.top + hole.height + GAP;
  if (under <= lowest) {
    return { top: under, left };
  }
  const over = hole.top - GAP - words.height;
  return { top: over >= EDGE ? over : Math.max(EDGE, lowest), left };
}
