'use client';

import { bulkResolveActions } from '@/app/actions/founder-actions/resolve';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { useConfirm } from './confirm';

/**
 * Clears the "when you have time" items in one go, keeping blog reviews.
 * Asks first, because it can sweep dozens of items. It is given the exact
 * ones on the page, so nothing goes that nobody has seen.
 */
export function ClearActionsButton({ ids }: { readonly ids: string[] }) {
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();
  const count = ids.length;

  if (count === 0) {
    return null;
  }

  const onClick = async () => {
    const ok = await confirm({
      title: `Clear ${count} thing${count === 1 ? '' : 's'}?`,
      hint: 'Everything under “When you have time” goes, but blog posts to review stay. Sellers are not touched.',
      yes: 'Clear them',
    });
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
      className="-my-2 -mr-2 min-h-10 rounded-lg px-2 text-link text-sm hover:underline disabled:opacity-50"
    >
      {pending ? 'Clearing…' : 'Clear all'}
    </button>
  );
}
