'use client';

import { STAGES } from '@/lib/pipeline-stages';
import type { DealStatus } from '@repo/database/generated/client';
import { cn } from '@repo/design-system/lib/utils';
import {
  CheckIcon,
  ClockIcon,
  HouseIcon,
  type LucideIcon,
  XIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useConfirm } from '../confirm';
import { PopUp } from '../pop-up';
import { type SheetSeller, useSellerSheet } from './seller-sheet';

/**
 * Where a card can go: the six stages in order, then the three ways off the
 * board. The board, the menu on a card and the card's own page all open this
 * one, so a stage means the same thing everywhere.
 */

function Row({
  mark,
  label,
  hint,
  now = false,
  onClick,
}: {
  mark: ReactNode;
  label: string;
  hint: string;
  /** Where they are already. */
  now?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-current={now || undefined}
        className={cn(
          'flex min-h-[3.25rem] w-full items-center gap-3.5 px-4 text-left outline-offset-[-3px] hover:bg-accent/60 active:bg-accent',
          now && 'bg-accent/60'
        )}
      >
        <span className="flex size-6 shrink-0 items-center justify-center">
          {mark}
        </span>
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 py-2">
          <span className="font-semibold text-base">{label}</span>
          <span className="text-muted-foreground text-sm">
            {now ? 'They are here now' : hint}
          </span>
        </span>
      </button>
    </li>
  );
}

const LIST = 'divide-y overflow-hidden rounded-2xl border bg-card';

/** Behind them, here, or still to come. */
function Step({ at, i }: { at: number; i: number }) {
  if (i < at) {
    return <CheckIcon aria-hidden className="size-[1.125rem] text-link" />;
  }
  return (
    <span
      aria-hidden
      className={cn(
        'size-3 rounded-full',
        i === at ? 'bg-primary ring-4 ring-primary/20' : 'border-2 border-input'
      )}
    />
  );
}

const Mark = ({ icon: Icon }: { icon: LucideIcon }) => (
  <Icon aria-hidden className="size-5 text-muted-foreground" />
);

export function MoveSheet({
  seller,
  status,
  open,
  onClose,
  onMove,
}: {
  seller: SheetSeller;
  status: DealStatus;
  open: boolean;
  onClose: () => void;
  onMove: (to: DealStatus) => void;
}) {
  const ask = useSellerSheet();
  const confirm = useConfirm();
  const who = seller.first ?? 'this seller';
  const at = STAGES.findIndex((s) => s.key === status);

  const pick = (to: DealStatus) => {
    onClose();
    if (to !== status) {
      onMove(to);
    }
  };
  const complete = async () => {
    onClose();
    const yes = await confirm({
      title: 'Is the sale completed?',
      hint: `We own the home. ${seller.first ?? 'This seller'} leaves the board.`,
      yes: 'Yes, completed',
    });
    if (yes) {
      onMove('completed');
    }
  };
  const leave = (step: 'later' | 'why') => {
    onClose();
    ask({ seller, step });
  };

  return (
    <PopUp
      open={open}
      onClose={onClose}
      title={`Where is ${who} now?`}
      testId="move-sheet"
    >
      <ul className={LIST}>
        {STAGES.map((s, i) => (
          <Row
            key={s.key}
            mark={<Step at={at} i={i} />}
            label={s.label}
            hint={s.hint}
            now={i === at}
            onClick={() => pick(s.key)}
          />
        ))}
      </ul>
      <div>
        <p className="pb-2 font-medium text-muted-foreground text-sm">
          Or take them off the board
        </p>
        <ul className={LIST}>
          <Row
            mark={<Mark icon={HouseIcon} />}
            label="Sale completed"
            hint="The home is ours"
            onClick={complete}
          />
          <Row
            mark={<Mark icon={ClockIcon} />}
            label="Not now"
            hint="We ask again later"
            onClick={() => leave('later')}
          />
          <Row
            mark={<Mark icon={XIcon} />}
            label="Close"
            hint="Not for us"
            onClick={() => leave('why')}
          />
        </ul>
      </div>
    </PopUp>
  );
}
