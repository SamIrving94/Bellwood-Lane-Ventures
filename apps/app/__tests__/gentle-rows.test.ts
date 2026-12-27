import { describe, expect, it } from 'vitest';
import {
  isMoving,
  mergeGroups,
  mergeRows,
  settled,
  settledGroups,
  withoutGone,
} from '../app/(authenticated)/components/home/gentle-rows';

const rows = (ids: string) => [...ids].map((id) => ({ id }));
/** "a -b +c": a is still here, b is on its way out, c has just come. */
const drawn = (list: ReturnType<typeof mergeRows>) =>
  list.map((r) => `${r.gone ? '-' : r.isNew ? '+' : ''}${r.row.id}`).join(' ');

describe('rows that come and go by themselves', () => {
  it.each([
    ['one in the middle goes', 'abcd', 'abd', 'a b -c d'],
    ['the first goes', 'abc', 'bc', '-a b c'],
    ['two in a row go, in the order they had', 'abcd', 'ad', 'a -b -c d'],
    ['somebody new on top', 'abc', 'xabc', '+x a b c'],
    ['one goes as another comes', 'abc', 'axc', 'a -b +x c'],
    ['they change places', 'abc', 'cab', 'c a b'],
    ['nobody is left', 'ab', '', '-a -b'],
    ['nothing changed', 'ab', 'ab', 'a b'],
  ])('%s', (_what, before, now, want) => {
    expect(drawn(mergeRows(settled(rows(before)), rows(now)))).toBe(want);
  });

  it('lets one that is still folding away finish', () => {
    const first = mergeRows(settled(rows('abc')), rows('ac'));
    expect(drawn(first)).toBe('a -b c');
    expect(drawn(mergeRows(first, rows('a')))).toBe('a -b -c');
    // Undone in that moment: it is back, and opens again.
    expect(drawn(mergeRows(first, rows('abc')))).toBe('a +b c');
  });
});

describe('the same, in groups', () => {
  const group = (key: string, ids: string) => ({
    key,
    label: key,
    rows: rows(ids),
  });
  const read = (groups: ReturnType<typeof mergeGroups>) =>
    groups.map((g) => `${g.key}: ${drawn(g.rows)}`);

  it('moves somebody who wrote out of one and into the other', () => {
    const before = settledGroups([group('new', 'ab'), group('late', 'cd')]);
    const merged = mergeGroups(before, [
      group('wrote', 'c'),
      group('new', 'ab'),
      group('late', 'd'),
    ]);
    expect(read(merged)).toEqual(['wrote: +c', 'new: a b', 'late: -c d']);
    expect(isMoving(merged)).toBe(true);
    const after = withoutGone(merged);
    expect(read(after)).toEqual(['wrote: c', 'new: a b', 'late: d']);
    expect(isMoving(after)).toBe(false);
  });

  it('keeps a group that has emptied until its last row is away', () => {
    const before = settledGroups([
      group('wrote', 'a'),
      group('new', 'b'),
      group('late', 'c'),
    ]);
    const merged = mergeGroups(before, [
      group('wrote', 'a'),
      group('late', 'c'),
    ]);
    expect(read(merged)).toEqual(['wrote: a', 'new: -b', 'late: c']);
    expect(withoutGone(merged).map((g) => g.key)).toEqual(['wrote', 'late']);
  });
});
