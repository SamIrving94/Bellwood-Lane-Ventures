'use client';

import {
  type Cell,
  PLACES,
  PLAIN,
  SCORES,
  STEP,
  type ScoutAsk,
  countFor,
  picked,
} from '@/lib/scout-ask';
import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { PopUp } from '../../components/pop-up';
import { buttonStyle } from '../../components/seller/button-style';

/**
 * Everything the list can be sorted or cut down by, in one place. It used to
 * be sixteen buttons across the top of the page. The button at the foot says
 * how many homes the choice leaves before it is made.
 */

function Group({ title, children }: { title: string; children: ReactNode }) {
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

function Pick({
  on,
  count,
  onPick,
  children,
}: {
  on: boolean;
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
        'inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 font-medium text-[15px]',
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

const homes = (n: number) => `${n} ${n === 1 ? 'home' : 'homes'}`;

export function SortAndFilter({
  ask,
  cells,
  onGo,
}: {
  ask: ScoutAsk;
  cells: Cell[];
  onGo: (ask: ScoutAsk) => void;
}) {
  const [open, setOpen] = useState(false);
  const [want, setWant] = useState(ask);
  const set = (part: Partial<ScoutAsk>) =>
    setWant((was) => ({ ...was, ...part, show: STEP }));
  /** How many there would be with this one picked too. */
  const withIt = (part: Partial<ScoutAsk>) =>
    countFor(cells, { ...want, ...part });
  const count = countFor(cells, want);
  const on = picked(ask).length;

  return (
    <>
      <button
        type="button"
        data-press
        aria-haspopup="dialog"
        onClick={() => {
          setWant(ask);
          setOpen(true);
        }}
        className={cn(
          'relative flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 font-medium text-[15px] hover:bg-accent',
          on > 0 ? 'text-link' : 'text-muted-foreground'
        )}
      >
        <SlidersHorizontalIcon aria-hidden className="size-5" />
        <span className="sr-only md:not-sr-only">Sort and filter</span>
        {on > 0 && (
          <span
            aria-hidden
            className="absolute top-2 left-7 size-2.5 rounded-full border-2 border-background bg-primary"
          />
        )}
      </button>
      <PopUp
        open={open}
        onClose={() => setOpen(false)}
        title="Sort and filter"
        footer={
          <>
            <button
              type="button"
              disabled={count === 0}
              onClick={() => {
                setOpen(false);
                onGo(want);
              }}
              className={buttonStyle(true)}
            >
              {count === 0 ? 'No homes like that' : `Show ${homes(count)}`}
            </button>
            {picked(want).length > 0 && (
              <button
                type="button"
                onClick={() => set(PLAIN)}
                className={buttonStyle(false)}
              >
                Clear
              </button>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-6">
          <Group title="Which first?">
            <Pick on={!want.best} onPick={() => set({ best: false })}>
              Newest
            </Pick>
            <Pick on={want.best} onPick={() => set({ best: true })}>
              Best score
            </Pick>
          </Group>
          <Group title="How good?">
            {SCORES.map((s) => (
              <Pick
                key={s.key}
                on={want.score === s.key}
                count={withIt({ score: s.key })}
                onPick={() =>
                  set({ score: want.score === s.key ? null : s.key })
                }
              >
                {s.title}
              </Pick>
            ))}
          </Group>
          <Group title="Where from?">
            {PLACES.map((p) => (
              <Pick
                key={p.key}
                on={want.place === p.key}
                count={withIt({ place: p.key })}
                onPick={() =>
                  set({ place: want.place === p.key ? null : p.key })
                }
              >
                {p.title}
              </Pick>
            ))}
          </Group>
          <Group title="Only these">
            <Pick
              on={want.valued}
              count={withIt({ valued: true })}
              onPick={() => set({ valued: !want.valued })}
            >
              We have valued
            </Pick>
            <Pick
              on={want.prime}
              count={withIt({ prime: true })}
              onPick={() => set({ prime: !want.prime })}
            >
              Prime and blocks
            </Pick>
          </Group>
        </div>
      </PopUp>
    </>
  );
}

/** What is picked, over the list, each one a tap to take off. */
export function PickedRow({
  ask,
  onGo,
}: {
  ask: ScoutAsk;
  onGo: (ask: ScoutAsk) => void;
}) {
  const now = picked(ask);
  if (now.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {now.map((p) => (
        <button
          key={p.title}
          type="button"
          data-press
          onClick={() => onGo(p.off)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent pr-3 pl-4 font-medium text-[15px] hover:bg-secondary"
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
