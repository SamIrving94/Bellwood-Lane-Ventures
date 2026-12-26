'use client';

import { updateDealStatus } from '@/app/actions/deals/update-status';
import { STAGE_ASKS, stageLabel } from '@/lib/pipeline-stages';
import type { DealStatus } from '@repo/database/generated/client';
import { useState } from 'react';
import { toast } from 'sonner';
import { useSave } from '../saving';
import { type SheetSeller, useSellerSheet } from './seller-sheet';

/**
 * Moves a card to another stage, then asks for the date that stage needs
 * ("When is the viewing?") when nothing is booked. Without the question a
 * move left the seller on the list with no next step.
 *
 * `status` is where to show it: it moves on the tap, and goes back if the
 * save fails.
 */
export function useStageMove(seller: SheetSeller, saved: DealStatus) {
  const ask = useSellerSheet();
  const { busy, save } = useSave();
  const [going, setGoing] = useState<DealStatus | null>(null);
  if (going === saved) {
    setGoing(null);
  }

  const move = async (to: DealStatus, back?: DealStatus) => {
    setGoing(to);
    const ok = await save(() => updateDealStatus(seller.dealId, to), {
      say: null,
      then: ({ nothingBooked }) => {
        const book = STAGE_ASKS[to];
        if (nothingBooked && book) {
          ask({ seller, step: 'when', book });
          return;
        }
        toast(
          `${seller.first ?? 'This seller'} is at ${stageLabel(to)}.`,
          back && {
            action: { label: 'Undo', onClick: () => move(back) },
          }
        );
      },
    });
    if (!ok) {
      setGoing(null);
    }
  };

  return {
    busy,
    status: going ?? saved,
    move: (to: DealStatus) => move(to, saved),
  };
}
