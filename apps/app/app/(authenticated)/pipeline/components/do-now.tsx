import { type CardFlag, cardFlag, stageLabel } from '@/lib/pipeline-stages';
import Link from 'next/link';
import type { BoardCard } from './pipeline-board';

type DoNowCard = Pick<
  BoardCard,
  | 'id'
  | 'status'
  | 'stageEnteredAt'
  | 'nextStepAt'
  | 'sellerName'
  | 'address'
  | 'postcode'
>;

/**
 * "Do now": the few sellers who need a person today, above the board.
 * New enquiries not yet called (with their timer), overdue next steps, and
 * cards with no next step. At most seven, most urgent first, so it reads
 * as a short to-do list, not a second board.
 */

const MAX = 7;
const RANK: Record<CardFlag['tone'], number> = { red: 0, amber: 1, green: 2 };
const STYLE: Record<CardFlag['tone'], string> = {
  red: 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40',
  amber:
    'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
  green:
    'border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40',
};

export function DoNow({
  cards,
  checkIns = [],
}: {
  cards: DoNowCard[];
  /** Parked ("Not now") sellers whose check-in date has come. */
  checkIns?: DoNowCard[];
}) {
  const due = checkIns.map((card) => ({
    card,
    flag: { tone: 'amber', text: 'Check in now' } as CardFlag,
  }));
  const flagged = cards
    .map((c) => ({
      card: c,
      flag: cardFlag({
        status: c.status,
        stageEnteredAt: c.stageEnteredAt,
        nextStepAt: c.nextStepAt,
      }),
    }))
    .filter((x): x is { card: DoNowCard; flag: CardFlag } => x.flag !== null)
    // New enquiries first (speed to lead), then by tone.
    .sort((a, b) => {
      const na = a.card.status === 'new_lead' ? 0 : 1;
      const nb = b.card.status === 'new_lead' ? 0 : 1;
      if (na !== nb) {
        return na - nb;
      }
      return RANK[a.flag.tone] - RANK[b.flag.tone];
    })
    .concat(due);

  if (flagged.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-4 text-center text-muted-foreground text-sm">
        ✅ Nothing to chase. Every seller has a next step.
      </div>
    );
  }

  return (
    <section>
      <h2 className="mb-2 font-semibold text-lg">
        Do now{' '}
        <span className="font-normal text-muted-foreground text-sm">
          ({flagged.length})
        </span>
      </h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {flagged.slice(0, MAX).map(({ card, flag }) => (
          <Link
            key={card.id}
            href={`/deals/${card.id}`}
            className={`rounded-lg border p-3 transition hover:shadow ${STYLE[flag.tone]}`}
          >
            <p className="font-semibold">{flag.text}</p>
            <p className="mt-0.5 text-sm">{card.sellerName || card.address}</p>
            <p className="text-muted-foreground text-xs">
              {card.status === 'withdrawn'
                ? 'Not now'
                : stageLabel(card.status)}
              {card.postcode ? ` · ${card.postcode}` : ''}
            </p>
          </Link>
        ))}
      </div>
      {flagged.length > MAX && (
        <p className="mt-1 text-muted-foreground text-xs">
          + {flagged.length - MAX} more, flagged on the board below.
        </p>
      )}
    </section>
  );
}
