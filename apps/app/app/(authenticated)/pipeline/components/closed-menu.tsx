'use client';

import { bringBack, setLostReason } from '@/app/actions/deals/plan';
import { LOST_REASONS, STAGE_ASKS } from '@/lib/pipeline-stages';
import {
  CalendarIcon,
  MessageCircleQuestionIcon,
  RotateCcwIcon,
} from 'lucide-react';
import { useState } from 'react';
import { MoreButton } from '../../components/more-button';
import { Choice, PopUp } from '../../components/pop-up';
import { useSave } from '../../components/saving';
import {
  type SheetSeller,
  useSellerSheet,
} from '../../components/seller/seller-sheet';

/** What can be done with a seller who is off the board. */
export function OffBoardMenu({
  seller,
  name,
  parked = false,
  reason = null,
}: {
  seller: SheetSeller;
  name: string;
  /** "Not now": they have a day to be asked again. */
  parked?: boolean;
  /** Why they were lost, to change it. */
  reason?: string | null;
}) {
  const ask = useSellerSheet();
  const { save } = useSave();
  const [why, setWhy] = useState(false);
  return (
    <>
      <MoreButton
        label={`More for ${name}`}
        title={name}
        items={[
          {
            icon: RotateCcwIcon,
            title: 'Back on the board',
            hint: 'You are talking again',
            onPick: () => {
              save(() => bringBack(seller.dealId), {
                say: null,
                // So they do not come back with nothing booked.
                after: () =>
                  ask({ seller, step: 'when', book: STAGE_ASKS.contacted }),
              });
            },
          },
          parked
            ? {
                icon: CalendarIcon,
                title: 'Ask another day',
                hint: 'Sooner or later than this',
                onPick: () => ask({ seller, step: 'later' }),
              }
            : {
                icon: MessageCircleQuestionIcon,
                title: 'Change why',
                hint: reason ?? 'No reason given yet',
                onPick: () => setWhy(true),
              },
        ]}
      />
      <PopUp open={why} onClose={() => setWhy(false)} title="Why did it end?">
        <div className="grid grid-cols-2 gap-2">
          {LOST_REASONS.map((r) => (
            <Choice
              key={r}
              title={r}
              hint={r === reason ? 'As it is now' : undefined}
              onClick={() => {
                setWhy(false);
                save(() => setLostReason(seller.dealId, r));
              }}
            />
          ))}
        </div>
      </PopUp>
    </>
  );
}
