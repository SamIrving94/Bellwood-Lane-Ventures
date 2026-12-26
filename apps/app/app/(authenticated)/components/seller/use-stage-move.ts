'use client';

import { undoLastOutcome } from '@/app/actions/deals/outcome';
import { updateDealStatus } from '@/app/actions/deals/update-status';
import { STAGE_ASKS, stageLabel } from '@/lib/pipeline-stages';
import type { UndoToken } from '@/lib/seller-outcome';
import type { DealStatus } from '@repo/database/generated/client';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { thenLookAgain } from '../look-again';
import { sayNotSaved, tried } from '../saving';
import { type SheetSeller, useSellerSheet } from './seller-sheet';
import { noticePlace } from './taps';

/** Where to show the card. Null: where the database has it. */
type Show = (at: DealStatus | null) => void;

/** Long enough to look up, see it is wrong, and tap Undo. */
const SHOW_MS = 8000;

/** A question over the board would knock the next card out of your hand. */
const handsFree = async () => {
  while (document.documentElement.dataset.dragging !== undefined) {
    await new Promise((wait) => setTimeout(wait, 120));
  }
};

/**
 * Moves a card to another stage, then asks for the date that stage needs
 * ("When is the viewing?") when nothing is booked. Without the question a
 * move left the seller on the list with no next step.
 *
 * It moves on the tap, and goes back if the save fails.
 */
export function useMoveCard() {
  const ask = useSellerSheet();

  return useCallback(
    async (seller: SheetSeller, to: DealStatus, show: Show) => {
      const undo = async (token: UndoToken) => {
        show(token.before.status);
        const r = await tried(() => undoLastOutcome(token));
        if (r.ok) {
          toast('Put back as it was.', noticePlace());
        } else {
          show(null);
          sayNotSaved(r, () => undo(token), noticePlace());
        }
      };
      const move = async () => {
        show(to);
        const r = await tried(() => updateDealStatus(seller.dealId, to));
        if (!r.ok) {
          show(null);
          sayNotSaved(r, move, noticePlace());
          return;
        }
        const token = r.answer.undo;
        const moved = `${seller.first ?? 'This seller'} is at ${stageLabel(to)}.`;
        const say = (words: string) =>
          toast(words, {
            ...noticePlace(),
            duration: SHOW_MS,
            action: {
              label: 'Undo',
              onClick: thenLookAgain(() => undo(token)),
            },
          });
        const book = STAGE_ASKS[to];
        if (r.answer.nothingBooked && book) {
          await handsFree();
          ask({
            seller,
            step: 'when',
            book,
            move: token,
            onSkip: () => say(`${moved} No date yet.`),
          });
        } else {
          say(moved);
        }
      };
      await move();
    },
    [ask]
  );
}

/** The same for a page about one seller. */
export function useStageMove(seller: SheetSeller, saved: DealStatus) {
  const moveCard = useMoveCard();
  const [going, setGoing] = useState<DealStatus | null>(null);
  if (going === saved) {
    setGoing(null);
  }
  return {
    status: going ?? saved,
    move: (to: DealStatus) => moveCard(seller, to, setGoing),
  };
}
