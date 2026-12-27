'use client';

import { setTodos } from '@/app/actions/founder-actions/set-todos';
import { useState } from 'react';
import { useConfirm } from './confirm';
import { thenLookAgain } from './look-again';
import { tell, tryingAgain } from './notice';
import { sayNotSaved, tried } from './saving';

/**
 * Clears the "when you have time" items in one go, keeping guides to read.
 * Asks first, because it can sweep dozens of them, and can be undone. It is
 * given the exact ones on the page, so nothing goes that nobody has seen.
 */
export function ClearActionsButton({ ids }: { readonly ids: string[] }) {
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();

  if (ids.length === 0 && !busy) {
    return null;
  }

  const set = async (which: string[], to: 'open' | 'dismissed') => {
    setBusy(true);
    tryingAgain('clear all');
    const r = await tried(() => setTodos(which, to));
    setBusy(false);
    if (!r.ok) {
      sayNotSaved(r, () => set(which, to), 'clear all');
    } else if (to === 'open') {
      tell('All put back.');
    } else {
      tell('Cleared.', {
        action: {
          label: 'Undo',
          onClick: thenLookAgain(() => set(which, 'open')),
        },
      });
    }
  };

  const onClick = async () => {
    const sure = await confirm({
      // No number: "20 emails to agents" is one line there, and 20 to clear.
      title: 'Clear this list?',
      hint: 'Everything under “When you have time” goes. Guides to read stay, and sellers are not touched.',
      yes: 'Clear it',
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
