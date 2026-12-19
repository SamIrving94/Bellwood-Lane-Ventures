import {
  INTERNAL_KEY,
  isInternalVisitor,
  setInternalVisitor,
} from '@repo/analytics/posthog/internal';
import { describe, expect, it } from 'vitest';

/** A browser's localStorage, minus the browser. */
const memoryStore = () => {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => {
      items.set(k, v);
    },
    removeItem: (k: string) => {
      items.delete(k);
    },
  };
};

/** Storage that throws on every call, as a locked-down browser's does. */
const blockedStore = {
  getItem: (): string | null => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};

describe("the team's don't-count-this-browser switch", () => {
  it('is off in a browser that never pressed the button', () => {
    expect(isInternalVisitor(memoryStore())).toBe(false);
  });

  it('turns on and off, and keeps a single key', () => {
    const store = memoryStore();
    expect(setInternalVisitor(true, store)).toBe(true);
    expect(isInternalVisitor(store)).toBe(true);
    expect([...store.items.keys()]).toEqual([INTERNAL_KEY]);

    expect(setInternalVisitor(false, store)).toBe(true);
    expect(isInternalVisitor(store)).toBe(false);
    expect(store.items.size).toBe(0);
  });

  it('only counts the value it writes itself', () => {
    const store = memoryStore();
    store.setItem(INTERNAL_KEY, 'true');
    expect(isInternalVisitor(store)).toBe(false);
  });

  it('never throws when storage is blocked, and says the switch did not hold', () => {
    expect(isInternalVisitor(blockedStore)).toBe(false);
    expect(setInternalVisitor(true, blockedStore)).toBe(false);
    expect(setInternalVisitor(false, blockedStore)).toBe(false);
  });

  it('treats no storage at all (the server) as off', () => {
    expect(isInternalVisitor(null)).toBe(false);
    expect(setInternalVisitor(true, null)).toBe(false);
  });
});
