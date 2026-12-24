'use client';

import { bringBack } from '@/app/actions/deals/plan';
import { STAGE_ASKS } from '@/lib/pipeline-stages';
import { useTransition } from 'react';
import { toast } from 'sonner';
import {
  type SheetSeller,
  useSellerSheet,
} from '../../components/seller/seller-sheet';

/**
 * Puts a parked ("Not now") or closed seller back on the board, at Talking,
 * and asks when you talk next so they do not come back with nothing booked.
 */
export function BringBackButton({ seller }: { seller: SheetSeller }) {
  const [isPending, startTransition] = useTransition();
  const ask = useSellerSheet();
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          try {
            await bringBack(seller.dealId);
            ask({ seller, step: 'when', book: STAGE_ASKS.contacted });
          } catch {
            toast.error('That did not work. Try again.');
          }
        })
      }
      className="min-h-11 rounded-xl border px-4 font-medium text-sm hover:bg-accent disabled:opacity-50"
    >
      {isPending ? 'Moving…' : 'Back on the board'}
    </button>
  );
}
