'use client';

import { setLostReason } from '@/app/actions/deals/plan';
import {
  CHASE_LIMIT,
  type CardFlag,
  LOST_REASONS,
  STAGE_ASKS,
} from '@/lib/pipeline-stages';
import type { SellerPerson } from '@/lib/seller-people';
import type { DealStatus } from '@repo/database/generated/client';
import { useTransition } from 'react';
import { toast } from 'sonner';
import {
  CallButton,
  DoneButton,
  MessageLink,
  WhatsAppButton,
} from '../../components/seller/seller-buttons';
import { useSellerSheet } from '../../components/seller/seller-sheet';
import { useSellerTap } from '../../components/seller/use-seller-tap';
import { BringBackButton } from '../../pipeline/components/bring-back-button';

/**
 * The top of a pipeline card: who they are, one tap to reach them, and what
 * happens next. The same four buttons as everywhere else, so a call or a
 * message from here books the next step too.
 */

type Props = {
  seller: SellerPerson;
  status: DealStatus;
  flag: CardFlag | null;
  /** "Call, tomorrow, 10:00am". */
  next: string;
  lostReason: string | null;
  /** Tries so far, while the seller is New. */
  tries: number;
};

const TONE: Record<CardFlag['tone'], string> = {
  red: 'bg-red-100 text-red-900 ring-red-300 dark:bg-red-950 dark:text-red-200',
  amber:
    'bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-950 dark:text-amber-200',
  green:
    'bg-emerald-100 text-emerald-900 ring-emerald-300 dark:bg-emerald-950 dark:text-emerald-200',
};

/** Three tries, then a person closes it (founders, 20 Dec 2026). */
function Tries({ seller, tries }: { seller: SellerPerson; tries: number }) {
  const { isPending, tap } = useSellerTap(seller.dealId);
  const done = Math.min(tries, CHASE_LIMIT);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px]">
      <span aria-hidden className="text-lg tracking-widest">
        {'●'.repeat(done)}
        {'○'.repeat(CHASE_LIMIT - done)}
      </span>
      <span>
        {done} of {CHASE_LIMIT} tries
      </span>
      {tries >= CHASE_LIMIT && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => tap({ kind: 'close', reason: 'No reply' })}
          className="ml-auto min-h-11 rounded-xl border bg-background px-4 font-semibold hover:bg-accent disabled:opacity-50"
        >
          Close: no reply
        </button>
      )}
    </div>
  );
}

function NextStep({ seller, next }: { seller: SellerPerson; next: string }) {
  const ask = useSellerSheet();
  return (
    <div className="mt-4 flex items-center gap-3 rounded-xl bg-secondary py-1.5 pr-1.5 pl-4">
      <p className="min-w-0 flex-1 py-2 text-base leading-snug">
        <b>Next:</b> {next}
      </p>
      <button
        type="button"
        onClick={() =>
          ask({ seller, step: 'when', book: STAGE_ASKS.contacted })
        }
        className="min-h-12 shrink-0 rounded-xl border bg-background px-4 font-semibold text-[15px] hover:bg-accent"
      >
        Change
      </button>
    </div>
  );
}

function WhyLost({
  dealId,
  lostReason,
}: { dealId: string; lostReason: string | null }) {
  const [isPending, startTransition] = useTransition();
  return (
    <div className="mt-5 border-t pt-4">
      <p className="font-semibold">Why was it lost?</p>
      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        {LOST_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={lostReason === r}
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                try {
                  await setLostReason(dealId, r);
                } catch {
                  toast.error('That did not work. Try again.');
                }
              })
            }
            className={`min-h-11 rounded-full border px-4 ${
              lostReason === r
                ? 'bg-foreground text-background'
                : 'hover:bg-accent'
            }`}
          >
            {r}
          </button>
        ))}
      </div>
    </div>
  );
}

const CLOSED: DealStatus[] = ['completed', 'rejected', 'withdrawn'];

export function ContactPanel({
  seller,
  status,
  flag,
  next,
  lostReason,
  tries,
}: Props) {
  const closed = CLOSED.includes(status);
  const lost = closed && status !== 'completed';
  const details = [seller.phone, seller.email].filter(Boolean).join(' · ');
  return (
    <div className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-xl">{seller.name}</p>
          <p className="break-words text-muted-foreground text-sm">
            {details || 'No contact details'}
          </p>
        </div>
        {flag && (
          <span
            className={`rounded-full px-3 py-1 font-semibold text-sm ring-1 ${TONE[flag.tone]}`}
          >
            {flag.text}
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
        <CallButton seller={seller} main />
        <MessageLink seller={seller} label="Messages" />
        <WhatsAppButton seller={seller} />
        {!closed && <DoneButton seller={seller} />}
      </div>

      {!closed && <NextStep seller={seller} next={next} />}
      {status === 'new_lead' && <Tries seller={seller} tries={tries} />}
      {lost && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-secondary py-1.5 pr-1.5 pl-4">
          <p className="min-w-0 flex-1 py-2 text-base leading-snug">{next}</p>
          <BringBackButton seller={seller} />
        </div>
      )}
      {lost && <WhyLost dealId={seller.dealId} lostReason={lostReason} />}
    </div>
  );
}
