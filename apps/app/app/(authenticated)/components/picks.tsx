'use client';

import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';

/**
 * The parts of a "Sort and filter": the button that opens it, the choices in
 * it, and what is picked shown over the list afterwards.
 */

export function FilterButton({
  count,
  onClick,
}: {
  /** How many things are picked. */
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-press
      data-tour="sort"
      aria-haspopup="dialog"
      onClick={onClick}
      className={cn(
        'relative flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 font-medium text-sm hover:bg-accent',
        count > 0 ? 'text-link' : 'text-muted-foreground'
      )}
    >
      <SlidersHorizontalIcon aria-hidden className="size-5" />
      <span className="sr-only md:not-sr-only">Sort and filter</span>
      {count > 0 && (
        <span
          aria-hidden
          className="absolute top-2 left-7 size-2.5 rounded-full border-2 border-background bg-primary"
        />
      )}
    </button>
  );
}

export function PickGroup({
  title,
  children,
}: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="mb-2 font-semibold text-base">
        {title}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Pick({
  on,
  count,
  onPick,
  children,
}: {
  on: boolean;
  /** How many it would leave. */
  count?: number;
  onPick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      data-press
      aria-pressed={on}
      // One that would leave nothing is not worth a tap.
      disabled={count === 0 && !on}
      onClick={onPick}
      className={cn(
        'inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 font-medium text-sm',
        on
          ? 'border-primary bg-primary text-primary-foreground'
          : 'bg-card hover:bg-accent disabled:bg-transparent disabled:text-muted-foreground/70'
      )}
    >
      {on && <CheckIcon aria-hidden className="size-4" />}
      {children}
      {count !== undefined && (
        <span
          className={cn(
            'font-normal tabular-nums',
            !on && 'text-muted-foreground'
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}

/** What is picked, over the list, each one a tap to take off. */
export function PickedRow({
  picked,
}: { picked: { title: string; onOff: () => void }[] }) {
  if (picked.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {picked.map((p) => (
        <button
          key={p.title}
          type="button"
          data-press
          onClick={p.onOff}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent pr-3 pl-4 font-medium text-sm hover:bg-secondary"
        >
          {p.title}
          <XIcon
            aria-label="Take off"
            className="size-4 text-muted-foreground"
          />
        </button>
      ))}
    </div>
  );
}
