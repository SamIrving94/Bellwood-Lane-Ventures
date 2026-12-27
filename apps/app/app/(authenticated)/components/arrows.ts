import type { KeyboardEvent } from 'react';

/**
 * The arrow keys move between the answers in a pop-up, the way they lie on
 * the screen. Tab still works, one after the other.
 */

export type Box = { left: number; top: number; width: number; height: number };

const KEYS = {
  ArrowDown: { across: false, back: false },
  ArrowUp: { across: false, back: true },
  ArrowRight: { across: true, back: false },
  ArrowLeft: { across: true, back: true },
} as const;

export type Arrow = keyof typeof KEYS;

const isArrow = (key: string): key is Arrow => key in KEYS;

/** Along the way we are going, and across it. */
type Span = { from: number; to: number; side: [number, number] };

const spanOf = (
  { left, top, width, height }: Box,
  { across, back }: (typeof KEYS)[Arrow]
): Span => {
  const x: [number, number] = [left, left + width];
  const y: [number, number] = [top, top + height];
  const [along, side] = across ? [x, y] : [y, x];
  // Going back is the same thing in a mirror.
  return back
    ? { from: -along[1], to: -along[0], side }
    : { from: along[0], to: along[1], side };
};

const middle = ([a, b]: [number, number]) => (a + b) / 2;
const ROUNDING = 1;

/** Which one is next that way: the nearest row, then the nearest in it. */
export function nextBox(
  boxes: Box[],
  current: number,
  arrow: Arrow
): number | null {
  const way = KEYS[arrow];
  const here = spanOf(boxes[current], way);
  const ahead = boxes
    .map((box, i) => ({ i, ...spanOf(box, way) }))
    .filter(
      (b) =>
        b.from >= here.to - ROUNDING &&
        // Left and right stay in the row.
        (!way.across ||
          (b.side[0] < here.side[1] - ROUNDING &&
            b.side[1] > here.side[0] + ROUNDING))
    );
  const row = Math.min(...ahead.map((b) => b.from));
  const off = (b: Span) => Math.abs(middle(b.side) - middle(here.side));
  const [next] = ahead
    .filter((b) => b.from <= row + ROUNDING)
    .sort((a, b) => off(a) - off(b));
  return next?.i ?? null;
}

const TYPING = 'input, textarea, select, [contenteditable]';

/** For whatever holds the answers. Each one is marked `data-answer`. */
export function onArrow(e: KeyboardEvent<HTMLElement>) {
  const { key, target, currentTarget } = e;
  const held = e.altKey || e.ctrlKey || e.metaKey || e.shiftKey;
  if (!isArrow(key) || held || (target as Element).matches(TYPING)) {
    return;
  }
  const answers = [
    ...currentTarget.querySelectorAll<HTMLElement>(
      '[data-answer]:not(:disabled)'
    ),
  ];
  if (answers.length === 0) {
    return;
  }
  e.preventDefault();
  const current = answers.indexOf(target as HTMLElement);
  if (current < 0) {
    answers.at(KEYS[key].back ? -1 : 0)?.focus();
    return;
  }
  const next = nextBox(
    answers.map((a) => a.getBoundingClientRect()),
    current,
    key
  );
  if (next !== null) {
    answers[next].focus();
  }
}
