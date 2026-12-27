import { aboutPounds, pounds } from '@/lib/money';
import type { Range } from '@/lib/scout-worth';
import { cn } from '@repo/design-system/lib/utils';
import type { ReactNode } from 'react';

/**
 * Three prices and how they sit together: what we say, what they ask, what we
 * would offer. Each has its own shape as well as its own colour, on the line
 * and beside its name, so it reads without colour too.
 */

type Which = 'ours' | 'asking' | 'offer';

const SHAPES: Record<Which, string> = {
  ours: 'rounded-full bg-foreground',
  asking: 'rotate-45 rounded-[3px] bg-plum',
  offer: 'rounded-full border-[3.5px] border-info bg-card',
};

function Mark({ which, className }: { which: Which; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block size-3.5 shrink-0 ring-2 ring-card',
        SHAPES[which],
        className
      )}
    />
  );
}

/** "16% less". Nothing when it is the same. */
const besides = (under: number | null): string | null =>
  under ? `${Math.abs(under)}% ${under > 0 ? 'less' : 'more'}` : null;

function Price({
  which,
  label,
  pence,
  under = null,
}: {
  which: Which;
  label: string;
  pence: number | null;
  under?: number | null;
}) {
  return (
    <div className="@min-[17.5rem]:block flex min-w-0 items-baseline gap-2.5">
      <dt className="flex items-center gap-2 text-muted-foreground text-sm">
        <Mark which={which} />
        {label}
      </dt>
      <dd className="mt-0.5">
        <span className="block whitespace-nowrap font-semibold @min-[26rem]:text-2xl text-[1.1875rem] tabular-nums leading-tight">
          {pence
            ? (which === 'asking' ? pounds : aboutPounds)(pence)
            : 'Not known'}
        </span>
        <span className="text-muted-foreground text-sm">{besides(under)}</span>
      </dd>
    </div>
  );
}

/** Room left at both ends, as a share of the whole line. */
const EDGE = 0.07;

export function PricePicture({
  figure,
  asking,
  offer,
  askingUnder = null,
  offerUnder = null,
  range,
  whose = 'We say',
}: {
  figure: number;
  asking: number | null;
  /** Left out when there can be none. */
  offer?: number | null;
  askingUnder?: number | null;
  offerUnder?: number | null;
  range: Range | null;
  whose?: string;
}) {
  const all = [figure, asking, offer, range?.low, range?.high].filter(
    (n): n is number => typeof n === 'number' && n > 0
  );
  const low = Math.min(...all);
  const wide = Math.max(...all) - low || figure;
  const at = (pence: number) =>
    `${((EDGE + ((pence - low) / wide) * (1 - EDGE * 2)) * 100).toFixed(2)}%`;

  const mark = (which: Which, pence: number | null | undefined): ReactNode =>
    pence ? (
      <span
        className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 flex"
        style={{ left: at(pence) }}
      >
        <Mark which={which} className="size-[1.125rem]" />
      </span>
    ) : null;

  return (
    <div className="@container">
      <dl
        className={cn(
          'grid gap-x-3 gap-y-2',
          offer === undefined
            ? '@min-[17.5rem]:grid-cols-2'
            : '@min-[17.5rem]:grid-cols-3'
        )}
      >
        <Price which="ours" label={whose} pence={figure} />
        <Price
          which="asking"
          label="They ask"
          pence={asking}
          under={askingUnder}
        />
        {offer !== undefined && (
          <Price
            which="offer"
            label="Our offer"
            pence={offer}
            under={offerUnder}
          />
        )}
      </dl>
      {/* The numbers above say all of this, so it is only for looking at. */}
      <div aria-hidden className="relative mt-4 h-7">
        <span className="-translate-y-1/2 absolute inset-x-0 top-1/2 h-1.5 rounded-full bg-muted" />
        {range && (
          <span
            className="-translate-y-1/2 absolute top-1/2 h-4 rounded-full bg-good-tint"
            style={{
              left: at(range.low),
              right: `calc(100% - ${at(range.high)})`,
            }}
          />
        )}
        {mark('offer', offer)}
        {mark('asking', asking)}
        {mark('ours', figure)}
      </div>
      {range && (
        <p className="mt-1.5 flex items-baseline gap-2 text-muted-foreground text-sm">
          <span
            aria-hidden
            className="inline-block h-2.5 w-5 shrink-0 rounded-full bg-good-tint ring-1 ring-good-line"
          />
          {range.words}
        </p>
      )}
    </div>
  );
}
