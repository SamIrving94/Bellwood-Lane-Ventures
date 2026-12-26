'use client';

import { recordOutcome, undoLastOutcome } from '@/app/actions/deals/outcome';
import { leavesTheList } from '@/lib/needs-you';
import type { OutcomeInput, UndoToken } from '@/lib/seller-outcome';
import { usePathname } from 'next/navigation';
import { type ExternalToast, toast } from 'sonner';
import { thenLookAgain } from '../look-again';
import { attempt, sayNotSaved } from '../saving';
import { useNeeds } from './needs-context';

/** Long enough to read it, look up and tap Undo. */
const SHOW_MS = 8000;

/** Pages with the thing to do at the bottom, where a toast would cover it. */
const BUSY_BELOW = ['/inbox/', '/catch-up'];

export function useToastPlace(): Pick<ExternalToast, 'position'> {
  const pathname = usePathname();
  return BUSY_BELOW.some((p) => pathname.startsWith(p))
    ? { position: 'top-center' }
    : {};
}

/**
 * One tap on a seller. The list and the number move at once
 * (needs-context.tsx); then it is saved, what happens next is said, and Undo
 * is offered. If the save fails they come back, with "Try again".
 */
export function useSellerTap(dealId: string) {
  const { going, start, saved, putBack } = useNeeds();
  const place = useToastPlace();

  const undo = async (token: UndoToken) => {
    const r = await attempt(() => undoLastOutcome(token));
    if (r.ok) {
      putBack(dealId);
      toast('Put back as it was.', place);
    } else {
      sayNotSaved(r, () => undo(token), place);
    }
  };

  const tap = async (input: OutcomeInput, onStart?: () => void) => {
    onStart?.();
    start(dealId, leavesTheList(input) ? 'leaving' : 'busy');
    const r = await attempt(() => recordOutcome(dealId, input));
    if (r.ok) {
      saved(dealId);
      toast(r.said, {
        ...place,
        duration: SHOW_MS,
        action: { label: 'Undo', onClick: thenLookAgain(() => undo(r.undo)) },
      });
    } else {
      putBack(dealId);
      sayNotSaved(r, () => tap(input), place);
    }
  };

  return { isPending: going.has(dealId), tap };
}
