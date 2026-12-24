'use client';

import { recordOutcome, undoLastOutcome } from '@/app/actions/deals/outcome';
import type { OutcomeInput, UndoToken } from '@/lib/seller-outcome';
import { usePathname } from 'next/navigation';
import { useTransition } from 'react';
import { type ExternalToast, toast } from 'sonner';

/** Long enough to read it, look up and tap Undo. */
const SHOW_MS = 8000;

const OFFLINE = 'No signal, so nothing was saved. Try again.';

/** Pages with the thing to do at the bottom, where a toast would cover it. */
const BUSY_BELOW = ['/inbox/', '/catch-up'];

export function useToastPlace(): Pick<ExternalToast, 'position'> {
  const pathname = usePathname();
  return BUSY_BELOW.some((p) => pathname.startsWith(p))
    ? { position: 'top-center' }
    : {};
}

/** Say what happens next, with one tap to take it back. */
export function sayDone(
  said: string,
  undo: UndoToken,
  place: Pick<ExternalToast, 'position'> = {}
) {
  toast(said, {
    ...place,
    duration: SHOW_MS,
    action: {
      label: 'Undo',
      onClick: async () => {
        const r = await undoLastOutcome(undo).catch(() => ({
          ok: false as const,
          error: OFFLINE,
        }));
        if (r.ok) {
          toast('Put back as it was.', place);
        } else {
          toast.error(r.error, place);
        }
      },
    },
  });
}

/**
 * One tap on a seller: save it, say what happens next, offer Undo. The list
 * and the number update themselves (recordOutcome refreshes every page).
 */
export function useSellerTap(dealId: string) {
  const [isPending, startTransition] = useTransition();
  const place = useToastPlace();
  const tap = (input: OutcomeInput, onSaved?: () => void) =>
    startTransition(async () => {
      const r = await recordOutcome(dealId, input).catch(() => ({
        ok: false as const,
        error: OFFLINE,
      }));
      if (r.ok) {
        onSaved?.();
        sayDone(r.said, r.undo, place);
      } else {
        toast.error(r.error, place);
      }
    });
  return { isPending, tap };
}
