'use client';

import { cn } from '@repo/design-system/lib/utils';
import { type ReactNode, useLayoutEffect, useRef } from 'react';

/** How long grey shapes are held back, as `animate-late` says it. */
const HELD_MS = 250;
/** One lot going and the next coming is one moment, give or take. */
const SAME_MOMENT_MS = 50;

/** Since when there have been some on the screen, and when the last went. */
let since = 0;
let gone = Number.NEGATIVE_INFINITY;

/**
 * Holds what is in it back for a quarter of a second, so a quick page never
 * flashes its grey shapes. A page can arrive in two parts, and then the second
 * lot of shapes takes over from the first. It carries on from where they were,
 * or they would blink.
 */
export function Late({
  as: Box = 'div',
  className,
  children,
}: {
  /** `span` inside a line of words. */
  as?: 'div' | 'span';
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement & HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const now = performance.now();
    if (now - gone > SAME_MOMENT_MS) {
      since = now;
    } else if (box.current) {
      box.current.style.animationDelay = `${HELD_MS - (now - since)}ms`;
    }
    return () => {
      gone = performance.now();
    };
  }, []);
  return (
    <Box ref={box} aria-hidden className={cn('animate-late', className)}>
      {children}
    </Box>
  );
}
