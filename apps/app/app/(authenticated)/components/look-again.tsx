'use client';

import { useRouter } from 'next/navigation';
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

/** Lends the page's own refresh to what is not on a page: a notice's button. */
export function LookAgain() {
  const lookAgain = useLookAgain();
  useEffect(() => {
    refresh = lookAgain;
    return () => {
      refresh = null;
    };
  }, [lookAgain]);
  return null;
}

/**
 * For Undo and "Try again" in a notice, which can outlive the page it came
 * from. Next redraws a page only for a change that page can make itself: press
 * Undo on another one and it is saved, but nothing on screen moves.
 */
export const thenLookAgain = (work: () => unknown) => async () => {
  await work();
  refresh?.();
};
