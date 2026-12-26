'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { freshPass } from './pass';

/** Reads the page again, when there is a signal to read it with. */
export function useLookAgain() {
  const router = useRouter();
  return useCallback(async () => {
    if (navigator.onLine) {
      await freshPass();
      router.refresh();
    }
  }, [router]);
}

let refresh: (() => void) | null = null;

type Visit = { page: string };
let visit: Visit = { page: '' };
let before: string | null = null;

/** The page on screen. A new one each time, also for one they come back to. */
export const thisVisit = () => visit;

/** Where they were before this page. Null for the first one they opened. */
export const lastPage = () => before;

/** Lends the page's own refresh to what is not on a page: a notice's button. */
export function LookAgain() {
  const look = useLookAgain();
  const path = usePathname();
  const page = `${path}?${useSearchParams()}`;
  useEffect(() => {
    refresh = look;
    return () => {
      refresh = null;
    };
  }, [look]);
  useEffect(() => {
    visit = { page };
  }, [page]);
  useEffect(
    () => () => {
      before = path;
    },
    [path]
  );
  return null;
}

/** The same, for code that is not on a page either. */
export const lookAgain = () => refresh?.();

/**
 * For Undo and "Try again" in a notice, which can outlive the page it came
 * from. Next redraws a page only for a change that page can make itself: press
 * Undo on another one and it is saved, but nothing on screen moves.
 */
export const thenLookAgain = (work: () => unknown) => async () => {
  await work();
  lookAgain();
};
