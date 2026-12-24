'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/**
 * Said when part of a page could not be read, so a short list is never taken
 * for a finished one.
 */
export function DidNotLoad({
  children = 'Some of this did not load, so someone may be missing.',
}: { children?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
    >
      <p className="flex-1 text-base">{children}</p>
      <button
        type="button"
        disabled={isPending}
        onClick={() => startTransition(() => router.refresh())}
        className="min-h-11 rounded-xl border bg-card px-4 font-semibold text-foreground disabled:opacity-50"
      >
        {isPending ? 'Trying…' : 'Try again'}
      </button>
    </div>
  );
}
