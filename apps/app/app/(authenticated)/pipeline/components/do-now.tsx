import type { DoNowItem } from '@/lib/do-now';
import { type CardFlag, stageLabel } from '@/lib/pipeline-stages';
import Link from 'next/link';

/**
 * "Do now": the few sellers who need a person today, above the board.
 * New enquiries not yet called (with their timer), overdue next steps, and
 * cards with no next step. Only the most urgent few show, so it reads as a
 * short to-do list, not a second board. Who is in it: lib/do-now.ts.
 */

const MAX = 7;
const STYLE: Record<CardFlag['tone'], string> = {
  red: 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40',
  amber:
    'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
  green:
    'border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40',
};

export function DoNow({
  items: flagged,
  max = MAX,
  onBoard = false,
}: {
  items: DoNowItem[];
  max?: number;
  /** True on the Pipeline page, where the rest are on the board below. */
  onBoard?: boolean;
}) {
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
        {flagged.slice(0, max).map(({ card, flag }) => (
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
      {flagged.length > max &&
        (onBoard ? (
          <p className="mt-1 text-muted-foreground text-xs">
            + {flagged.length - max} more, flagged on the board below.
          </p>
        ) : (
          <Link
            href="/pipeline"
            className="mt-2 block rounded-xl border border-dashed px-4 py-3 text-center text-muted-foreground text-sm hover:bg-accent"
          >
            See all {flagged.length} in Pipeline →
          </Link>
        ))}
    </section>
  );
}
