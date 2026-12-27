import { describe, expect, it } from 'vitest';
import {
  type Arrow,
  type Box,
  nextBox,
} from '../app/(authenticated)/components/arrows';

/** Two columns, then one that takes the whole row, then two more. */
const at = (left: number, top: number, width = 100): Box => ({
  left,
  top,
  width,
  height: 60,
});
const GRID = [
  at(0, 0),
  at(110, 0),
  at(0, 70),
  at(110, 70),
  at(0, 140, 210),
  at(0, 210),
  at(110, 210),
];
const walk = (from: number, ...arrows: Arrow[]) =>
  arrows.reduce<number | null>(
    (now, arrow) => (now === null ? null : nextBox(GRID, now, arrow)),
    from
  );

describe('the arrow keys in a pop-up', () => {
  it('go straight down and up a column', () => {
    expect(walk(1, 'ArrowDown')).toBe(3);
    expect(walk(3, 'ArrowUp')).toBe(1);
  });

  it('never jump over a row that has only one answer', () => {
    expect(walk(2, 'ArrowDown')).toBe(4);
    expect(walk(3, 'ArrowDown')).toBe(4);
    expect(walk(6, 'ArrowUp')).toBe(4);
  });

  it('stay in the row, left and right', () => {
    expect(walk(2, 'ArrowRight')).toBe(3);
    expect(walk(3, 'ArrowLeft')).toBe(2);
    expect(walk(3, 'ArrowRight')).toBeNull();
    expect(walk(4, 'ArrowRight')).toBeNull();
  });

  it('stop at the ends', () => {
    expect(walk(0, 'ArrowUp')).toBeNull();
    expect(walk(5, 'ArrowDown')).toBeNull();
  });
});
