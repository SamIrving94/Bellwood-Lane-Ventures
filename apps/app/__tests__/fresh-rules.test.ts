import { describe, expect, it } from 'vitest';
import {
  type Watch,
  isChat,
  isNews,
  isOld,
  isShared,
  isStill,
  mayAsk,
} from '../app/(authenticated)/components/shell/fresh-rules';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const NOW = 100 * MINUTE;
const ago = (ms: number) => NOW - ms;

const watch = (over: Partial<Watch> = {}): Watch => ({
  drawn: 'one',
  drawnAt: ago(MINUTE),
  askedAt: ago(MINUTE),
  usedAt: ago(MINUTE),
  lookedFor: null,
  lookedAt: 0,
  ...over,
});

describe('which pages keep up with the other person', () => {
  it.each([
    ['/', true],
    ['/pipeline', true],
    ['/inbox', true],
    ['/inbox/seller/abc', true],
    ['/inbox/number/abc', true],
    ['/deals/abc', true],
    ['/leads', true],
    ['/coming-up', true],
    // A page to type on, and pages about how things are set.
    ['/deals/abc/pack', false],
    ['/deals/offer-config', false],
    ['/settings/ai', false],
    ['/research', false],
  ])('%s: %s', (path, want) => {
    expect(isShared(path)).toBe(want);
  });
});

describe('a conversation is on the page', () => {
  it.each([
    ['/inbox/seller/abc', false, true],
    ['/inbox/number/abc', false, true],
    // A phone shows the details alone. A computer has both halves there.
    ['/deals/abc', false, false],
    ['/deals/abc', true, true],
    ['/pipeline', true, false],
    ['/deals/email-log', true, false],
  ])('%s, room for both halves: %s', (path, both, want) => {
    expect(isChat(path, both)).toBe(want);
  });
});

describe('when it asks', () => {
  it('asks every half a minute, and sooner in a conversation', () => {
    const w = watch({ askedAt: ago(12 * SECOND) });
    expect(mayAsk('time', w, NOW)).toBe(false);
    expect(mayAsk('time', w, NOW, true)).toBe(true);
    expect(mayAsk('time', watch(), NOW)).toBe(true);
  });

  it('asks at once when they come back from a call, but not twice', () => {
    expect(mayAsk('back', watch({ askedAt: ago(5 * SECOND) }), NOW)).toBe(true);
    expect(mayAsk('back', watch({ askedAt: ago(SECOND) }), NOW)).toBe(false);
  });

  it('leaves the database to sleep when nobody is there', () => {
    const w = watch({ usedAt: ago(16 * MINUTE), drawnAt: ago(16 * MINUTE) });
    expect(mayAsk('time', w, NOW)).toBe(false);
    expect(isOld(w, NOW)).toBe(false);
  });
});

describe('when the page is read again', () => {
  it('only when something has changed', () => {
    expect(isNews('one', watch(), NOW)).toBe(false);
    expect(isNews('two', watch(), NOW)).toBe(true);
    // The page was drawn while the mark could not be read.
    expect(isNews('two', watch({ drawn: null }), NOW)).toBe(true);
  });

  it('once for each change, and again when that did not come off', () => {
    const looked = { lookedFor: 'two', lookedAt: ago(20 * SECOND) };
    expect(isNews('two', watch(looked), NOW)).toBe(false);
    expect(isNews('three', watch(looked), NOW)).toBe(true);
    expect(
      isNews('two', watch({ ...looked, lookedAt: ago(2 * MINUTE) }), NOW)
    ).toBe(true);
  });

  it('every five minutes anyway, because "39 min late" goes on', () => {
    expect(isOld(watch({ drawnAt: ago(4 * MINUTE) }), NOW)).toBe(false);
    expect(isOld(watch({ drawnAt: ago(6 * MINUTE) }), NOW)).toBe(true);
  });

  it('never under a finger', () => {
    expect(isStill(ago(400), NOW)).toBe(false);
    expect(isStill(ago(2 * SECOND), NOW)).toBe(true);
  });
});
