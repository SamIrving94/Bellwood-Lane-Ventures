'use client';

import { bulkResolveActions } from '@/app/actions/founder-actions/resolve';
import { useTransition } from 'react';
import { toast } from 'sonner';

/**
 * Clears the "when you have time" items in one go, keeping blog reviews.
 * Asks first, because it can sweep dozens of items. It is given the exact
 * ones on the page, so nothing goes that nobody has seen.
 */
export function ClearActionsButton({ ids }: { readonly ids: string[] }) {
  const [pending, startTransition] = useTransition();
  const count = ids.length;

  if (count === 0) {
    return null;
  }

  const onClick = () => {
    const ok = window.confirm(
      `Clear ${count} item${count === 1 ? '' : 's'}?\n\nBlog reviews stay. Everything else in "When you have time" goes. Sellers are not touched.`
    );
    if (!ok) {
      return;
    }
    startTransition(async () => {
      try {
        await bulkResolveActions(ids, 'dismissed');
      } catch {
        toast.error('That did not work. Try again.');
      }
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className="min-h-9 rounded-lg px-2 text-muted-foreground text-sm underline-offset-4 hover:underline disabled:opacity-50"
    >
      {pending ? 'Clearing…' : 'Clear all'}
    </button>
  );
}
