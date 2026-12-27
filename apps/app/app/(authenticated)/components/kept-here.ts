'use client';

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';

/**
 * What was typed or picked over a list, kept with this visit to the page. Go
 * into something and come Back, or refresh, and the list is as you left it;
 * open the page afresh and it starts clean. It lives in the browser's own
 * history and never in the address, so nobody's name ends up in a link.
 */

const KEY = 'keptHere';
/** Safari refuses more than a hundred writes in thirty seconds. */
const WAIT_MS = 300;

type Kept = Record<string, unknown>;

const read = (): Kept => window.history.state?.[KEY] ?? {};

const keep = (what: Kept) =>
  window.history.replaceState(
    { ...window.history.state, [KEY]: { ...read(), ...what } },
    ''
  );

export function useKeptHere<T extends string | number | null>(
  /** Its name on this page. */
  name: string,
  start: T
): [T, (to: T) => void] {
  const [value, setValue] = useState(start);
  const [looked, setLooked] = useState(false);

  // The server cannot know it, so it is put back before anything is painted.
  useLayoutEffect(() => {
    const was = read()[name];
    if (was !== undefined) {
      setValue(was as T);
    }
    setLooked(true);
  }, [name]);

  // After every draw: a save on the page makes Next forget it.
  useEffect(() => {
    if (!looked || (read()[name] ?? start) === value) {
      return;
    }
    const later = setTimeout(() => keep({ [name]: value }), WAIT_MS);
    return () => clearTimeout(later);
  });

  return [value, useCallback((to: T) => setValue(to), [])];
}

/** How far down each list is that scrolls by itself. */
const placesIn = (el: HTMLElement) =>
  Object.fromEntries(
    [...el.querySelectorAll<HTMLElement>('[data-place]')].map((list) => [
      list.dataset.place,
      Math.round(list.scrollTop),
    ])
  );

/**
 * The same for where each list inside `root` was, when lists scroll by
 * themselves (the columns of the board). The browser only remembers the page.
 * Name each list with `data-place`.
 */
export function useKeptPlaces(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) {
      return;
    }
    const was = (read().places ?? {}) as Record<string, number>;
    for (const list of el.querySelectorAll<HTMLElement>('[data-place]')) {
      list.scrollTop = was[list.dataset.place ?? ''] ?? 0;
    }

    let later: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      if (later) {
        clearTimeout(later);
        later = undefined;
        keep({ places: placesIn(el) });
      }
    };
    const scrolled = () => {
      clearTimeout(later);
      later = setTimeout(save, WAIT_MS);
    };
    // A scroll does not bubble, so it is caught on its way down. A click may
    // be on a link out of here, so what is still waiting is written first.
    el.addEventListener('scroll', scrolled, { capture: true, passive: true });
    el.addEventListener('click', save, true);
    return () => {
      clearTimeout(later);
      el.removeEventListener('scroll', scrolled, true);
      el.removeEventListener('click', save, true);
    };
  }, [root]);

  // After every draw, as above.
  useEffect(() => {
    if (root.current && !read().places) {
      keep({ places: placesIn(root.current) });
    }
  });
}
