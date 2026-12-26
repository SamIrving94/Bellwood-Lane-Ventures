'use client';

import { cn } from '@repo/design-system/lib/utils';
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

/**
 * Where notices show: just above whatever is at the bottom of the screen. A
 * page with the next thing to tap down there puts a spot of its own where a
 * notice covers nothing, and an open pop-up has one over it.
 */

/** Which one wins. Of two the same, the one drawn last. */
const LEVELS = { bottom: 0, page: 1, 'pop-up': 2 } as const;

type Spot = { el: HTMLElement; level: keyof typeof LEVELS };

let spots: Spot[] = [];
const watchers = new Set<() => void>();
const set = (next: Spot[]) => {
  spots = next;
  for (const watcher of watchers) {
    watcher();
  }
};

/** Not one that a wider or a narrower screen does without. */
const isDrawn = ({ el }: Spot) => el.getClientRects().length > 0;

const best = () =>
  spots.filter(isDrawn).reduce<Spot | null>(
    // biome-ignore lint/style/useExplicitLengthCheck: the last of the highest
    (a, b) => (a && LEVELS[a.level] > LEVELS[b.level] ? a : b),
    null
  );

const watch = (watcher: () => void) => {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
};

export const useNoticeSpot = () =>
  useSyncExternalStore(watch, best, () => null);

export function NoticeSpot({
  level = 'page',
  className,
}: { level?: Spot['level']; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const spot = { el, level };
    set([...spots, spot]);
    return () => set(spots.filter((s) => s !== spot));
  }, [level]);
  return (
    <div
      ref={ref}
      data-notice-spot={level}
      className={cn('pointer-events-none', className)}
    />
  );
}
