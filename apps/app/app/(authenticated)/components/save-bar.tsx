'use client';

import { type ReactNode, useEffect } from 'react';
import { NoticeSpot } from './notice-spot';

/**
 * Comes up at the bottom when something on a long page has changed, and stays
 * in reach until it is saved. The browser asks before the page is closed.
 */
export function SaveBar({
  words,
  children,
}: {
  /** How it stands: "2 changed, not saved yet". */
  words: string;
  /** The buttons. */
  children: ReactNode;
}) {
  useEffect(() => {
    const hold = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', hold);
    return () => window.removeEventListener('beforeunload', hold);
  }, []);
  return (
    <div
      data-save-bar
      className="sticky bottom-[calc(var(--tabs)+--spacing(3)+env(safe-area-inset-bottom))] z-10 flex animate-rise flex-wrap items-center gap-2 rounded-2xl border bg-card p-3 shadow-lg md:bottom-4"
    >
      <p
        className="min-w-[min(100%,10rem)] flex-1 pl-2 font-medium"
        role="status"
      >
        {words}
      </p>
      {children}
      <NoticeSpot className="absolute inset-x-0 bottom-full mb-2" />
    </div>
  );
}
