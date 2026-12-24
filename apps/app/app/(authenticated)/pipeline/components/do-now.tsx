import type { DoNowEntry } from '@/lib/latest-update';
import { type CardFlag, stageLabel } from '@/lib/pipeline-stages';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';

/**
 * "Do now": the few sellers who need a person today, above the board.
 * New enquiries not yet called (with their timer), overdue next steps, and
 * cards with no next step. Only the most urgent few show, so it reads as a
 * short to-do list, not a second board. Who is in it: lib/do-now.ts.
 */

const MAX = 7;
const PILL: Record<CardFlag['tone'], string> = {
  red: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  amber: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  green:
    'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
};

export function DoNow({
  items: flagged,
  max = MAX,
  onBoard = false,
}: {
  items: DoNowEntry[];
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
        {flagged.slice(0, max).map(({ card, flag, update }) => (
          <Link
            key={card.id}
            href={`/deals/${card.id}`}
            className="flex flex-col gap-1.5 rounded-xl border bg-card p-4 transition hover:shadow"
          >
            <p className="font-semibold">{card.sellerName || card.address}</p>
            {update && (
              <p className="line-clamp-3 text-sm">
                {update.text}
                {update.at && (
                  <span className="text-muted-foreground">
                    {' '}
                    {formatDistanceToNow(update.at, { addSuffix: true })}
                  </span>
                )}
              </p>
            )}
            <p className="mt-auto flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
              <span
                className={`rounded-full px-2 py-0.5 font-medium ${update?.needsReply ? PILL.red : PILL[flag.tone]}`}
              >
                {update?.needsReply ? 'Reply to them' : flag.text}
              </span>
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
