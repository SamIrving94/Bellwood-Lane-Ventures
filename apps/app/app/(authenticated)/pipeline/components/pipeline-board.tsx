'use client';

import {
  closeAsNoReply,
  logContact,
  parkCard,
  removeFromPipeline,
} from '@/app/actions/deals/plan';
import { updateDealStatus } from '@/app/actions/deals/update-status';
import {
  CHASE_LIMIT,
  type CardFlag,
  type LOST_REASONS,
  NOT_NOW_CHOICES,
  STAGES,
  cardFlag,
  whatsappLink,
} from '@/lib/pipeline-stages';
import type { Deal } from '@repo/database/generated/client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

/**
 * The one pipeline: every seller, from first enquiry to exchange. Each card
 * shows one flag (speed-to-lead timer, overdue, no next step), so the eye
 * goes to what needs doing. Colour always comes with words (dyslexia and
 * colour-blind safe).
 */

export type BoardCard = Deal & {
  nextStepAt: Date | null;
  nextStepNote: string | null;
  /** Where the card came from, e.g. "Facebook form" or "Website · Google Ads". */
  sourceLabel?: string;
  /** The model's one-line read of the card (display-only), if any. */
  summary?: string | null;
  /** Chase steps: tries so far on a New card (0 elsewhere). */
  tries?: number;
};

/** The reasons offered when taking a card off the board, most likely first. */
const REMOVE_REASONS: readonly (typeof LOST_REASONS)[number][] = [
  'Spam or test',
  'Duplicate',
  'Not suitable',
  'Not our area',
  'No reply',
  'Changed mind',
  'Sold elsewhere',
  'Went with an agent',
  'Wants more money',
];

type PipelineBoardProps = {
  initialDeals: BoardCard[];
  /** The founders' WhatsApp wording from Settings → Messages, if set. */
  whatsappTemplate?: string | null;
};

const COLUMN_TOP: Record<string, string> = {
  new_lead: 'border-t-slate-500',
  contacted: 'border-t-blue-500',
  valuation: 'border-t-amber-500',
  offer_made: 'border-t-purple-500',
  under_offer: 'border-t-emerald-500',
  exchanged: 'border-t-green-600',
};

const FLAG_STYLE: Record<CardFlag['tone'], string> = {
  red: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  amber: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  green:
    'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
};

const FLAG_RANK: Record<string, number> = { red: 0, amber: 1, green: 2 };

function formatGBP(pence: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(pence / 100);
}

export function flagFor(deal: BoardCard): CardFlag | null {
  return cardFlag({
    status: deal.status,
    stageEnteredAt: deal.stageEnteredAt,
    nextStepAt: deal.nextStepAt,
  });
}

function DealCard({
  deal,
  stageIndex,
  whatsappTemplate,
}: {
  deal: BoardCard;
  stageIndex: number;
  whatsappTemplate?: string | null;
}) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const flag = flagFor(deal);
  const [askingWhy, setAskingWhy] = useState(false);
  const [calling, setCalling] = useState(false);
  const wa = whatsappLink({
    phone: deal.sellerPhone,
    sellerName: deal.sellerName,
    postcode: deal.postcode,
    template: whatsappTemplate,
  });
  const tries = deal.status === 'new_lead' ? (deal.tries ?? 0) : 0;

  const run = (fn: () => Promise<void>) => {
    startTransition(async () => {
      await fn();
      router.refresh();
    });
  };

  const park = (months: number) => {
    startTransition(async () => {
      await parkCard(deal.id, months);
      setAskingWhy(false);
      router.refresh();
    });
  };

  const remove = (reason: string) => {
    startTransition(async () => {
      await removeFromPipeline(deal.id, reason);
      setAskingWhy(false);
      router.refresh();
    });
  };

  const canMoveForward = stageIndex < STAGES.length - 1;
  const canMoveBack = stageIndex > 0;

  const moveTo = (direction: 'forward' | 'back') => {
    const newIndex = direction === 'forward' ? stageIndex + 1 : stageIndex - 1;
    const newStatus = STAGES[newIndex].key;
    startTransition(async () => {
      await updateDealStatus(deal.id, newStatus);
      router.refresh();
    });
  };

  const hasAddress = deal.postcode.trim() !== '';

  return (
    <div
      className={`rounded-lg border bg-background p-3 shadow-sm ${isPending ? 'opacity-50' : ''}`}
    >
      <a
        href={`/deals/${deal.id}`}
        className="block transition-colors hover:text-primary"
      >
        <p className="font-semibold text-sm leading-tight">
          {deal.sellerName || deal.address}
        </p>
        <p className="mt-0.5 text-muted-foreground text-xs">
          {hasAddress ? deal.postcode : 'No address yet'}
        </p>
        {deal.sourceLabel && (
          <p className="mt-0.5 text-muted-foreground text-xs">
            From: <span className="font-medium">{deal.sourceLabel}</span>
          </p>
        )}
        {deal.summary && (
          <p className="mt-1 text-xs italic leading-snug" title="AI summary">
            ✨ {deal.summary}
          </p>
        )}
      </a>

      {flag && (
        <p
          className={`mt-2 inline-block rounded px-1.5 py-0.5 font-semibold text-[11px] ${FLAG_STYLE[flag.tone]}`}
        >
          {flag.text}
        </p>
      )}

      {tries > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="rounded bg-muted px-1.5 py-0.5 font-semibold text-[11px]">
            Try {Math.min(tries, CHASE_LIMIT)} of {CHASE_LIMIT}
          </span>
          {tries >= CHASE_LIMIT && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => run(() => closeAsNoReply(deal.id))}
              className="rounded border bg-background px-1.5 py-0.5 font-medium text-[11px] hover:bg-accent"
            >
              Close: no reply
            </button>
          )}
        </div>
      )}

      {deal.nextStepNote && deal.nextStepAt && (
        <p className="mt-1 text-muted-foreground text-xs">
          Next:{' '}
          {new Date(deal.nextStepAt).toLocaleDateString('en-GB', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
          })}{' '}
          · {deal.nextStepNote}
        </p>
      )}

      <div className="mt-2 flex items-center gap-2">
        <span className="rounded bg-muted px-1 py-0.5 text-[10px] capitalize">
          {deal.sellerType.replace('_', ' ')}
        </span>
        {(deal.ourOfferPence || deal.askingPricePence) && (
          <span className="text-[11px] text-muted-foreground">
            {formatGBP(deal.ourOfferPence || deal.askingPricePence || 0)}
          </span>
        )}
      </div>

      {(deal.sellerPhone || wa) && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {deal.sellerPhone && (
            <a
              href={`tel:${deal.sellerPhone.replace(/\s+/g, '')}`}
              onClick={() => setCalling(true)}
              className="rounded border bg-background px-2 py-0.5 font-medium text-[11px] hover:bg-accent"
            >
              📞 Call
            </a>
          )}
          {wa && (
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => run(() => logContact(deal.id, 'whatsapp'))}
              className="rounded border bg-background px-2 py-0.5 font-medium text-[11px] hover:bg-accent"
            >
              💬 WhatsApp
            </a>
          )}
        </div>
      )}

      {calling && (
        <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
          <span className="text-muted-foreground">Called?</span>
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setCalling(false);
              run(() => logContact(deal.id, 'call_answered'));
            }}
            className="rounded border bg-background px-1.5 py-0.5 hover:bg-accent"
          >
            Spoke to them
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setCalling(false);
              run(() => logContact(deal.id, 'call_no_answer'));
            }}
            className="rounded border bg-background px-1.5 py-0.5 hover:bg-accent"
          >
            No answer
          </button>
        </div>
      )}

      {askingWhy && (
        <div className="mt-2 rounded border bg-muted/40 p-2">
          <p className="font-medium text-[11px]">⏸ Not now? Check in:</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {NOT_NOW_CHOICES.map((c) => (
              <button
                key={c.months}
                type="button"
                disabled={isPending}
                onClick={() => park(c.months)}
                className="rounded border bg-background px-1.5 py-0.5 text-[11px] hover:bg-accent"
              >
                in {c.label}
              </button>
            ))}
          </div>
          <p className="mt-2 font-medium text-[11px]">Or remove: why?</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {REMOVE_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                disabled={isPending}
                onClick={() => remove(r)}
                className="rounded border bg-background px-1.5 py-0.5 text-[11px] hover:bg-accent"
              >
                {r}
              </button>
            ))}
            <button
              type="button"
              disabled={isPending}
              onClick={() => setAskingWhy(false)}
              className="px-1.5 py-0.5 text-[11px] text-muted-foreground underline"
            >
              Cancel
            </button>
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Not now: it comes back on Today on that date. Removed: it moves to
            Lost &amp; done. Nothing is deleted.
          </p>
        </div>
      )}

      <div className="mt-2 flex items-center justify-between gap-1 border-t pt-2">
        <button
          type="button"
          disabled={!canMoveBack || isPending}
          onClick={() => moveTo('back')}
          className="rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-accent disabled:invisible"
          title={canMoveBack ? `Move to ${STAGES[stageIndex - 1].label}` : ''}
        >
          &larr; Back
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setAskingWhy((v) => !v)}
          className="rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-red-700"
          title="Take this card off the board"
        >
          ✕ Remove
        </button>
        <button
          type="button"
          disabled={!canMoveForward || isPending}
          onClick={() => moveTo('forward')}
          className="rounded px-1.5 py-0.5 font-medium text-[11px] text-primary hover:bg-accent disabled:invisible"
          title={
            canMoveForward ? `Move to ${STAGES[stageIndex + 1].label}` : ''
          }
        >
          {canMoveForward ? `${STAGES[stageIndex + 1].label} →` : ''}
        </button>
      </div>
    </div>
  );
}

export const PipelineBoard = ({
  initialDeals,
  whatsappTemplate,
}: PipelineBoardProps) => {
  // Render straight from the server prop — router.refresh() after a stage
  // move re-serialises it, so holding a useState copy would show stale
  // columns forever.
  const deals = initialDeals;

  return (
    // Phones: one stage per screen, swipe sideways between them (the
    // columns snap). Computers: the grid as before.
    <div className="kept-touch -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:snap-none md:grid-cols-3 md:gap-4 md:overflow-x-visible md:px-0 lg:grid-cols-6">
      {STAGES.map((stage, stageIndex) => {
        const stageDeals = deals
          .filter((d) => d.status === stage.key)
          .sort((a, b) => {
            const fa = FLAG_RANK[flagFor(a)?.tone ?? ''] ?? 3;
            const fb = FLAG_RANK[flagFor(b)?.tone ?? ''] ?? 3;
            if (fa !== fb) {
              return fa - fb;
            }
            return (
              new Date(a.stageEnteredAt).getTime() -
              new Date(b.stageEnteredAt).getTime()
            );
          });
        const stageValue = stageDeals.reduce(
          (sum, d) => sum + (d.ourOfferPence || d.askingPricePence || 0),
          0
        );

        return (
          <div
            key={stage.key}
            className={`flex min-h-[300px] w-[85vw] max-w-sm shrink-0 snap-center flex-col rounded-lg border border-t-4 bg-card md:w-auto md:max-w-none md:shrink ${COLUMN_TOP[stage.key] ?? ''}`}
          >
            <div className="border-b p-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-base">{stage.label}</h3>
                <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-xs">
                  {stageDeals.length}
                </span>
              </div>
              <p className="text-muted-foreground text-xs">
                {stage.hint}
                {stageValue > 0 ? ` · ${formatGBP(stageValue)}` : ''}
              </p>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-2">
              {stageDeals.map((deal) => (
                <DealCard
                  key={deal.id}
                  deal={deal}
                  stageIndex={stageIndex}
                  whatsappTemplate={whatsappTemplate}
                />
              ))}
              {stageDeals.length === 0 && (
                <p className="py-4 text-center text-muted-foreground text-xs">
                  Nobody here
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
