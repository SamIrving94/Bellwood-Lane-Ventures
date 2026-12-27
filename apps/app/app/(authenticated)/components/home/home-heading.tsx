'use client';

import { needsYouLine } from '@/lib/needs-you';
import { useState } from 'react';
import { PAGE_TITLE_ID } from '../page-bar';
import { useNeeds } from '../seller/needs-context';

/** `broken`: something could not be read, so never say "all done". */
export type ListState = 'ready' | 'first-day' | 'broken';

const NOBODY: Record<ListState, string> = {
  ready: 'All done',
  'first-day': 'No sellers yet',
  broken: 'Your list did not load',
};

/** The words at the top of Home, and in the bar once they scroll away. */
export function useHomeTitle(state: ListState): string {
  const { count } = useNeeds();
  return count > 0 ? needsYouLine(count) : NOBODY[state];
}

/** The greeting, THE number, and how much of the day is already behind you. */
export function HomeHeading({
  greeting,
  state,
  doneToday,
}: {
  greeting: string;
  state: ListState;
  doneToday: number;
}) {
  const { leaving } = useNeeds();
  const title = useHomeTitle(state);
  const [first] = useState(title);
  const done = doneToday + leaving;
  return (
    <div data-tour="home-count">
      <p className="text-lg text-muted-foreground leading-[max(1.4em,--spacing(7))]">
        {greeting}
      </p>
      <h1
        id={PAGE_TITLE_ID}
        tabIndex={-1}
        className="font-serif text-3xl leading-tight tracking-[-0.01em] outline-none md:text-4xl md:leading-[max(1.16em,--spacing(12))]"
      >
        {/* The new number slides in. The first one is just there. */}
        <span
          key={title}
          className={title === first ? undefined : 'block animate-rise'}
        >
          {title}
        </span>
      </h1>
      {done > 0 && (
        <p className="mt-1 text-base text-muted-foreground tabular-nums">
          {done} done today
        </p>
      )}
    </div>
  );
}
