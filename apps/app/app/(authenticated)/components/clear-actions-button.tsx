'use client';

import { setTodos } from '@/app/actions/founder-actions/set-todos';
import { useState } from 'react';
import { toast } from 'sonner';
import { useConfirm } from './confirm';
import { thenLookAgain } from './look-again';
import { sayNotSaved, tried } from './saving';

const SHOW_MS = 10_000;

/**
 * Clears the "when you have time" items in one go, keeping guides to read.
 * Asks first, because it can sweep dozens of them, and can be undone. It is
 * given the exact ones on the page, so nothing goes that nobody has seen.
 */
export function ClearActionsButton({ ids }: { readonly ids: string[] }) {
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const count = ids.length;

  if (count === 0 && !busy) {
    return null;
  }

  const set = async (which: string[], to: 'open' | 'dismissed') => {
    setBusy(true);
    const r = await tried(() => setTodos(which, to));
    setBusy(false);
    if (!r.ok) {
      sayNotSaved(r, () => set(which, to));
    } else if (to === 'open') {
      toast('All put back.');
    } else {
      toast(which.length === 1 ? 'Cleared.' : `Cleared all ${which.length}.`, {
        duration: SHOW_MS,
        action: {
          label: 'Undo',
          onClick: thenLookAgain(() => set(which, 'open')),
        },
      });
    }
  };

  const onClick = async () => {
    const sure = await confirm({
      title: `Clear ${count} thing${count === 1 ? '' : 's'}?`,
      hint: 'Everything under “When you have time” goes, but guides to read stay. Sellers are not touched.',
      yes: 'Clear them',
    });
    if (sure) {
      set(ids, 'dismissed');
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="-my-2 -mr-2 min-h-10 rounded-lg px-2 text-link text-sm hover:underline disabled:opacity-50"
    >
      {busy ? 'Clearing…' : 'Clear all'}
    </button>
  );
}
