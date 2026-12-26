'use client';

import type { LotStatus } from '@/lib/auction-ask';
import type { LotCard as Lot } from '@/lib/auction-cards';
import { together } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import {
  CheckIcon,
  ExternalLinkIcon,
  PhoneIcon,
  RotateCcwIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Facts } from '../../components/facts';
import { PopUp } from '../../components/pop-up';
import { buttonStyle } from '../../components/seller/button-style';

/** One lot: what it is, why to ring about it, and what we did. */

const sentences = (parts: string[]) => parts.map((p) => `${p}.`).join(' ');

/** Ring them, or read their page when we have no number for them. */
function Reach({ lot, main }: { lot: Lot; main: boolean }) {
  if (lot.phone) {
    return (
      <a
        href={`tel:${lot.phone.replace(/\s+/g, '')}`}
        aria-label={`Call ${lot.who.split('.')[0]}`}
        className={cn(buttonStyle(main), 'min-h-11')}
      >
        <PhoneIcon aria-hidden className="size-[1.125rem] shrink-0" />
        Call
      </a>
    );
  }
  return lot.href ? <OpenLot href={lot.href} main={main} /> : null;
}

function OpenLot({ href, main }: { href: string; main: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonStyle(main), 'min-h-11')}
    >
      <ExternalLinkIcon aria-hidden className="size-[1.125rem] shrink-0" />
      Open the lot
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Price({ lot }: { lot: Lot }) {
  return (
    <span className="block font-semibold text-lg tabular-nums leading-tight">
      {lot.price}
      {lot.priceNote && (
        <span className="font-normal text-muted-foreground text-sm">
          {' '}
          {lot.priceNote}
        </span>
      )}
    </span>
  );
}

function Check({ lot }: { lot: Lot }) {
  return lot.check.length > 0 ? (
    <span className="flex items-start gap-2">
      <TriangleAlertIcon
        aria-hidden
        className="mt-[0.2rem] size-4 shrink-0 text-warn-ink"
      />
      <span className="min-w-0">Check: {together(lot.check.join('. '))}.</span>
    </span>
  ) : null;
}

/** Everything else we know about it, over the page. */
function LotSheet({
  lot,
  open,
  onClose,
}: { lot: Lot; open: boolean; onClose: () => void }) {
  return (
    <PopUp
      open={open}
      onClose={onClose}
      title={lot.address}
      hint={`${lot.postcode}. ${lot.about}.`}
      footer={
        <>
          {lot.phone && <Reach lot={lot} main />}
          {lot.href && <OpenLot href={lot.href} main={!lot.phone} />}
        </>
      }
    >
      <div className="flex flex-col gap-3 text-base">
        <Price lot={lot} />
        {lot.headline && <p>{lot.headline}.</p>}
        {lot.why.length > 0 && <p>{together(sentences(lot.why))}</p>}
        <Check lot={lot} />
      </div>
      <Facts facts={lot.facts} />
      {!lot.soon && (
        <p className="text-muted-foreground text-sm">
          {lot.phone
            ? `The number is ${lot.phone}. `
            : 'Their number is on the lot’s page. '}
          Ring the auction house, not the owner.
        </p>
      )}
    </PopUp>
  );
}

const WAYS = {
  contacted: { title: 'Contacted', icon: CheckIcon },
  passed: { title: 'Pass', icon: XIcon },
  new: { title: 'Bring it back', icon: RotateCcwIcon },
} as const;

/** What makes sense next, for a lot that is there now. */
const NEXT: Record<LotStatus, LotStatus[]> = {
  new: ['contacted', 'passed'],
  contacted: ['new', 'passed'],
  passed: ['new'],
};

export function LotCard({
  lot,
  at,
  onDecide,
}: {
  lot: Lot;
  /** Where it is now, which may be ahead of the database. */
  at: LotStatus;
  onDecide: (to: LotStatus, byKey: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const small = [lot.who, lot.fresh && 'New this week.'].filter(Boolean);
  return (
    <li
      data-card={lot.id}
      className="@container relative flex flex-col rounded-2xl border bg-card shadow-xs transition-[box-shadow,background-color] has-[>button:active]:bg-accent/50 mouse:has-[>button:hover]:shadow-md"
    >
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex flex-1 flex-col gap-2.5 rounded-t-2xl px-4 pt-4 pb-3 text-left outline-offset-[-3px]"
      >
        <span className="block min-w-0 [overflow-wrap:anywhere]">
          <Price lot={lot} />
          <span className="mt-0.5 block text-base leading-snug">
            {lot.address}
          </span>
          <span className="block text-muted-foreground text-sm">
            {lot.postcode}
          </span>
          <span className="block text-muted-foreground text-sm">
            {lot.about}
          </span>
        </span>
        <span className="flex flex-col gap-2 text-sm">
          {lot.why.length > 0 && (
            <span className="font-medium">{together(sentences(lot.why))}</span>
          )}
          <Check lot={lot} />
          {lot.nearby && <span>{lot.nearby}</span>}
          <span className="text-muted-foreground">
            {together(small.join(' '))}
          </span>
        </span>
      </button>
      {!lot.soon && (
        <div className="flex flex-wrap gap-2 px-4 pb-4">
          <Reach lot={lot} main={at === 'new'} />
          {NEXT[at].map((to) => {
            const { title, icon: Icon } = WAYS[to];
            return (
              <button
                key={to}
                type="button"
                onClick={(e) => onDecide(to, e.detail === 0)}
                className={cn(buttonStyle(false), 'min-h-11')}
              >
                <Icon
                  aria-hidden
                  className="@min-[19.5rem]:block hidden size-[1.125rem] shrink-0"
                />
                {title}
              </button>
            );
          })}
        </div>
      )}
      <LotSheet lot={lot} open={open} onClose={() => setOpen(false)} />
    </li>
  );
}
