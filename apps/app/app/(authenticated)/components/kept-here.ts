'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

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
    const later = setTimeout(() => {
      window.history.replaceState(
        { ...window.history.state, [KEY]: { ...read(), [name]: value } },
        ''
      );
    }, WAIT_MS);
    return () => clearTimeout(later);
  });

  return [value, useCallback((to: T) => setValue(to), [])];
}
