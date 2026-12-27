'use client';

import type { Tour, TourStep } from '@/app/(authenticated)/guide/tours';
import { type Box, holeFor, wordsFor } from '@/lib/tour-place';
import {
  Dialog,
  DialogPortal,
  DialogPrimitive,
} from '@repo/design-system/components/ui/dialog';
import { cn } from '@repo/design-system/lib/utils';
import { XIcon } from 'lucide-react';
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react';
import { useLayer } from '../layers';
import { QUIET_BUTTON, buttonStyle } from '../seller/button-style';
import { inSight } from './in-sight';

/** The bar at the top of a page, and a little air. */
const UNDER_THE_BAR = 76;
/** The phone's own bar at the foot. */
const OVER_THE_FOOT = 88;
/** Taller than this much of the screen: show it from its top. */
const TALL = 0.4;

/** Only moves the page when some of the thing is out of sight. */
function bringIntoView(thing: HTMLElement) {
  const box = thing.getBoundingClientRect();
  const inView =
    box.top >= 0 && box.bottom <= window.innerHeight - OVER_THE_FOOT;
  // The menu and the bars stay where they are.
  if (inView || !thing.closest('main')) {
    return;
  }
  const before = thing.style.scrollMarginTop;
  thing.style.scrollMarginTop = `${UNDER_THE_BAR}px`;
  thing.scrollIntoView({
    behavior: 'instant',
    block: box.height > window.innerHeight * TALL ? 'start' : 'center',
  });
  thing.style.scrollMarginTop = before;
}

/** A phone and a computer have their own step for some things: one of the two. */
function stepsInSight(tour: Tour): TourStep[] {
  const seen = new Set<string>();
  return tour.steps.filter((step) => {
    if (seen.has(step.title) || !inSight(step.at)) {
      return false;
    }
    seen.add(step.title);
    return true;
  });
}

/** The page goes dark but for one thing, with a few words beside it. */
export function TourOver({ tour, onEnd }: { tour: Tour; onEnd: () => void }) {
  useLayer(true, onEnd);
  // Settled once, so "2 of 5" stays true.
  const [steps] = useState(() => stepsInSight(tour));
  const [at, setAt] = useState(0);
  /** It glides from one thing to the next, but the first is just there. */
  const [glides, setGlides] = useState(false);
  const [place, setPlace] = useState<{
    hole: Box;
    words: { top: number; left: number };
  } | null>(null);
  // State, not a ref: the pop-up is drawn a moment after this is.
  const [card, setCard] = useState<HTMLDivElement | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = steps[at];
  const last = at === steps.length - 1;
  const go = (to: number) => {
    if (to >= steps.length) {
      onEnd();
    } else if (to >= 0) {
      setGlides(true);
      setAt(to);
    }
  };

  useLayoutEffect(() => {
    if (!card) {
      return;
    }
    const thing = step && inSight(step.at);
    if (!thing) {
      // It has left the page since the tour began.
      onEnd();
      return;
    }
    const look = () => {
      const size = { width: card.offsetWidth, height: card.offsetHeight };
      const screen = {
        width: document.documentElement.clientWidth,
        height: window.innerHeight,
      };
      const hole = holeFor(thing.getBoundingClientRect(), size, screen);
      setPlace({ hole, words: wordsFor(hole, size, screen) });
    };
    bringIntoView(thing);
    look();
    const watch = new ResizeObserver(look);
    watch.observe(thing);
    watch.observe(card);
    window.addEventListener('resize', look);
    document.addEventListener('scroll', look, { capture: true, passive: true });
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', look);
      document.removeEventListener('scroll', look, { capture: true });
    };
  }, [card, step, onEnd]);

  if (!step) {
    return null;
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      go(at + 1);
    } else if (e.key === 'ArrowLeft') {
      go(at - 1);
    }
  };
  const glide = glides
    ? 'transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
    : '';

  return (
    <Dialog open onOpenChange={(open) => !open && onEnd()}>
      <DialogPortal>
        <DialogPrimitive.Overlay className="fade-in-0 fixed inset-0 z-50 animate-in overflow-hidden">
          {place && (
            <div
              className={cn(
                'absolute top-0 left-0 rounded-2xl shadow-[0_0_0_200vmax_rgb(8_20_15/0.66)] outline-2 outline-cream/70',
                glide
              )}
              style={{
                width: place.hole.width,
                height: place.hole.height,
                transform: `translate(${place.hole.left}px, ${place.hole.top}px)`,
              }}
            />
          )}
        </DialogPrimitive.Overlay>
        <DialogPrimitive.Content
          ref={setCard}
          onKeyDown={onKeyDown}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            next.current?.focus();
          }}
          className={cn(
            'fixed top-0 left-0 z-50 max-h-[calc(100dvh-1.5rem)] w-[min(21rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border bg-background p-5 text-foreground shadow-xl outline-none',
            glide,
            // Not `invisible`: that cannot take the keyboard.
            !place && 'opacity-0'
          )}
          style={
            place
              ? {
                  transform: `translate(${place.words.left}px, ${place.words.top}px)`,
                }
              : undefined
          }
        >
          {/* A screen reader is told the new words, and stays on Next. */}
          <div key={step.at} aria-live="polite" className="animate-appear">
            <DialogPrimitive.Title className="pr-10 font-serif text-xl leading-tight">
              {step.title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="mt-1.5 text-base text-muted-foreground">
              {step.words}
            </DialogPrimitive.Description>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2">
            <p className="mr-auto text-muted-foreground text-sm tabular-nums">
              {at + 1} of {steps.length}
            </p>
            {at > 0 && (
              <button
                type="button"
                onClick={() => go(at - 1)}
                className={QUIET_BUTTON}
              >
                Back
              </button>
            )}
            <button
              ref={next}
              type="button"
              onClick={() => go(at + 1)}
              className={cn(buttonStyle(true), 'min-h-11 flex-none px-5')}
            >
              {last ? 'Done' : 'Next'}
            </button>
          </div>
          <DialogPrimitive.Close
            aria-label="End the tour"
            data-press
            className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <XIcon aria-hidden className="size-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
