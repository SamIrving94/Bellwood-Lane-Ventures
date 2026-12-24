'use client';

import { updateDealStatus } from '@/app/actions/deals/update-status';
import { STAGE_ASKS } from '@/lib/pipeline-stages';
import type { DealStatus } from '@repo/database/generated/client';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { type SheetSeller, useSellerSheet } from './seller-sheet';

/**
 * Moves a card to another stage, then asks for the date that stage needs
 * ("When is the viewing?") when nothing is booked. Without the question a
 * move left the seller on the list with no next step.
 */
export function useStageMove(seller: SheetSeller) {
  const [isPending, startTransition] = useTransition();
  const ask = useSellerSheet();
  const move = (status: DealStatus) =>
    startTransition(async () => {
      try {
        const { nothingBooked } = await updateDealStatus(seller.dealId, status);
        const book = STAGE_ASKS[status];
        if (nothingBooked && book) {
          ask({ seller, step: 'when', book });
        }
      } catch {
        toast.error('That did not work. Try again.');
      }
    });
  return { isPending, move };
}
