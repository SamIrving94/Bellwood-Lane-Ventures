'use client';

import { CHASE_LIMIT, type CardFlag, STAGES } from '@/lib/pipeline-stages';
import { type SellerPerson, dialable } from '@/lib/seller-people';
import type { Deal } from '@repo/database/generated/client';
import { useSellerSheet } from '../../components/seller/seller-sheet';
import { useSellerTap } from '../../components/seller/use-seller-tap';
import { useStageMove } from '../../components/seller/use-stage-move';

/**
 * The one pipeline: every seller, from first enquiry to exchange. A card
 * carries a flag only when that seller is on Home's list, so the two never
 * disagree. Colour always comes with words (dyslexia and colour-blind safe).
 */

export type BoardCard = Deal & {
  nextStepAt: Date | null;
  nextStepNote: string | null;
  /** Where the card came from, e.g. "Facebook form" or "Website · Google Ads". */
  sourceLabel?: string;
  /** The model's one-line read of the card (display-only), if any. */
  summary?: string | null;
  /** Chase steps: tries so far on a New card (0 elsewhere). */
  tries: number;
  /** Why they need a person now, or null when they do not. */
  flag: CardFlag | null;
  person: SellerPerson;
};

type PipelineBoardProps = { initialDeals: BoardCard[] };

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

const CARD_BUTTON =
  'rounded border bg-background px-2 py-0.5 font-medium text-[11px] hover:bg-accent';

const MOVE_BUTTON =
  'whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] hover:bg-accent';

function DealCard({
  deal,
  stageIndex,
}: { deal: BoardCard; stageIndex: number }) {
  const { flag, person, tries } = deal;
  const ask = useSellerSheet();
  const { isPending: saving, tap } = useSellerTap(deal.id);
  const { isPending: moving, move } = useStageMove(person);
  const isPending = saving || moving;
  const number = dialable(person.phone);
  const before = STAGES[stageIndex - 1];
  const after = STAGES[stageIndex + 1];
  const price = deal.ourOfferPence || deal.askingPricePence;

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
          {deal.postcode.trim() === '' ? 'No address yet' : deal.postcode}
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
              onClick={() => tap({ kind: 'close', reason: 'No reply' })}
              className={CARD_BUTTON}
            >
              Close: no reply
            </button>
          )}
        </div>
      )}

      {deal.nextStepNote && deal.nextStepAt && (
        <p className="mt-1 text-muted-foreground text-xs">
          Next:{' '}
          {deal.nextStepAt.toLocaleDateString('en-GB', {
            timeZone: 'Europe/London',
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
        {price && (
          <span className="text-[11px] text-muted-foreground">
            {formatGBP(price)}
          </span>
        )}
      </div>

      {/* The same buttons as Home: ring them, message them, say it is done. */}
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {number && (
          <a
            href={`tel:${number}`}
            role="button"
            onClick={() => ask({ seller: person, called: true })}
            className={`${CARD_BUTTON} inline-flex items-center`}
          >
            📞 Call
          </a>
        )}
        {person.whatsapp && (
          <a
            href={person.whatsapp}
            role="button"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => tap({ kind: 'whatsapp' })}
            className={`${CARD_BUTTON} inline-flex items-center`}
          >
            💬 WhatsApp
          </a>
        )}
        <button
          type="button"
          disabled={isPending}
          onClick={() => ask({ seller: person })}
          className={CARD_BUTTON}
        >
          ✓ Done
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t pt-2">
        {before && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => move(before.key)}
            className={`${MOVE_BUTTON} text-muted-foreground`}
            title={`Move to ${before.label}`}
          >
            &larr; Back
          </button>
        )}
        <button
          type="button"
          disabled={isPending}
          onClick={() => ask({ seller: person, step: 'why' })}
          className={`${MOVE_BUTTON} text-muted-foreground hover:text-red-700`}
          title="Take this card off the board"
        >
          ✕ Remove
        </button>
        {after && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => move(after.key)}
            className={`${MOVE_BUTTON} font-medium text-primary`}
            title={`Move to ${after.label}`}
          >
            {after.label} &rarr;
          </button>
        )}
      </div>
    </div>
  );
}

export const PipelineBoard = ({ initialDeals }: PipelineBoardProps) => {
  // Render straight from the server prop: a tap or a stage move refreshes
  // it, so holding a useState copy would show stale columns forever.
  const deals = initialDeals;

  return (
    // Phones: one stage per screen, swipe sideways between them (the
    // columns snap). Computers: the grid as before.
    <div className="kept-touch -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:snap-none md:grid-cols-3 md:gap-4 md:overflow-x-visible md:px-0 lg:grid-cols-6">
      {STAGES.map((stage, stageIndex) => {
        const stageDeals = deals
          .filter((d) => d.status === stage.key)
          .sort((a, b) => {
            const fa = FLAG_RANK[a.flag?.tone ?? ''] ?? 3;
            const fb = FLAG_RANK[b.flag?.tone ?? ''] ?? 3;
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
                <DealCard key={deal.id} deal={deal} stageIndex={stageIndex} />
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
