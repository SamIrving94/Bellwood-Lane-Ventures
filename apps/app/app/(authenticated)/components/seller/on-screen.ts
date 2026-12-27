'use client';

import { useEffect } from 'react';

/**
 * Whose card is in front of them: the open row on Home, the conversation, or
 * "How did it go?" on top of either. When the other one of us does something
 * to that seller, they are told (shell/keep-fresh.tsx).
 */

const open: { dealId: string }[] = [];

export function useOnScreen(dealId: string | null) {
  useEffect(() => {
    if (!dealId) {
      return;
    }
    const mine = { dealId };
    open.push(mine);
    return () => {
      open.splice(open.indexOf(mine), 1);
    };
  }, [dealId]);
}

/** The one on top, when there are two. */
export const sellerOnScreen = (): string | null => open.at(-1)?.dealId ?? null;
