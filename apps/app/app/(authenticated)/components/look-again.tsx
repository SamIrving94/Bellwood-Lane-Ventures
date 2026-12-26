'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

let refresh: (() => void) | null = null;

/** Lends the page's own refresh to what is not on a page: a notice's button. */
export function LookAgain() {
  const router = useRouter();
  useEffect(() => {
    refresh = () => router.refresh();
    return () => {
      refresh = null;
    };
  }, [router]);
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
