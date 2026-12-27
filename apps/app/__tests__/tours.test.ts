import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  MAIN_NAV,
  NAV_GROUPS,
  menuTour,
} from '@/app/(authenticated)/components/shell/nav';
import { TOURS, type TourId, tourFor } from '@/app/(authenticated)/guide/tours';
import { holeFor, wordsFor } from '@/lib/tour-place';
import { describe, expect, it } from 'vitest';

const PAGES = join(__dirname, '../app/(authenticated)');

/** Every `data-tour` name written on a page. */
const names = new Set(MAIN_NAV.map(menuTour));
for (const file of readdirSync(PAGES, { recursive: true, encoding: 'utf8' })) {
  if (file.endsWith('.tsx')) {
    const code = readFileSync(join(PAGES, file), 'utf8');
    for (const [, name] of code.matchAll(/data-tour="([\w-]+)"/g)) {
      names.add(name);
    }
    for (const [, name] of code.matchAll(/data-tour=\{[^}]*'([\w-]+)'/g)) {
      names.add(name);
    }
  }
}

describe('the tours on the Guide page', () => {
  const steps = Object.entries(TOURS).flatMap(([id, tour]) =>
    tour.steps.map((step) => ({ id, ...step }))
  );

  it.each(steps)('$id: "$title" points at something real', ({ at }) => {
    expect(names).toContain(at);
  });

  it.each(steps)('$id: "$title" is quick to read', ({ title, words }) => {
    expect(title.split(' ').length).toBeLessThanOrEqual(5);
    expect(words.split(' ').length).toBeLessThanOrEqual(28);
    expect(words).not.toMatch(/[—–]/);
  });

  it('are all about a page in the menu', () => {
    const urls = [...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)].map(
      (item) => item.url
    );
    for (const [id, { url }] of Object.entries(TOURS)) {
      if (url !== null && id !== 'seller') {
        expect(urls).toContain(url);
      }
    }
  });

  it('knows which one fits the page you are on', () => {
    const fits: [string, TourId][] = [
      ['/', 'home'],
      ['/pipeline', 'pipeline'],
      ['/leads', 'scout'],
      ['/inbox/seller/abc', 'seller'],
      ['/deals/abc', 'seller'],
      ['/deals/email-log', 'menu'],
      ['/settings', 'menu'],
    ];
    for (const [path, id] of fits) {
      expect(tourFor(path)).toBe(id);
    }
  });
});

describe('where the words of a tour go', () => {
  const phone = { width: 390, height: 844 };
  const computer = { width: 1280, height: 800 };
  const words = { width: 336, height: 190 };
  const at = (
    thing: { top: number; left: number; width: number; height: number },
    screen: typeof phone
  ) => {
    const hole = holeFor(thing, words, screen);
    return { hole, words: wordsFor(hole, words, screen) };
  };

  it('go beside a row of the menu', () => {
    const { hole, words: w } = at(
      { top: 100, left: 12, width: 230, height: 44 },
      computer
    );
    expect(w.left).toBeGreaterThan(hole.left + hole.width);
    expect(w.top).toBe(hole.top);
  });

  it('go under something near the top', () => {
    const { hole, words: w } = at(
      { top: 60, left: 16, width: 358, height: 90 },
      phone
    );
    expect(w.top).toBeGreaterThan(hole.top + hole.height);
  });

  it('go over the bar at the foot of a phone', () => {
    const { hole, words: w } = at(
      { top: 780, left: 312, width: 78, height: 64 },
      phone
    );
    expect(w.top + words.height).toBeLessThan(hole.top);
    expect(w.left + words.width).toBeLessThanOrEqual(phone.width);
  });

  it('never cover a tall thing: it is cut short instead', () => {
    const { hole, words: w } = at(
      { top: 76, left: 16, width: 358, height: 1400 },
      phone
    );
    expect(w.top).toBeGreaterThanOrEqual(hole.top + hole.height);
    expect(w.top + words.height).toBeLessThanOrEqual(phone.height);
  });
});
