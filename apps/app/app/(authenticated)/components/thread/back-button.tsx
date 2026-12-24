'use client';

import { ChevronLeftIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';

/**
 * Back to where they came from: Home, the card or the Inbox. Opened from a
 * phone alert there is nowhere to go back to, so it goes Home.
 */
export function BackButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={() =>
        window.history.length > 1 ? router.back() : router.push('/')
      }
      className="flex h-12 w-11 shrink-0 items-center justify-center rounded-xl active:bg-accent md:hover:bg-accent"
    >
      <ChevronLeftIcon aria-hidden className="h-6 w-6" />
    </button>
  );
}
