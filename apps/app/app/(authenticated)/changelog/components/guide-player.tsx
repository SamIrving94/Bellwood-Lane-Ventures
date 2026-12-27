'use client';

import type { GuideStep, GuideSurface } from '@/lib/changelog/types';
import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon, LockIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isCalm } from '../../components/calm';
import { buttonStyle } from '../../components/seller/button-style';
import { MAIN_NAV, NAV_GROUPS } from '../../components/shell/nav';
import { Wordmark } from '../../components/wordmark';
import { MockPart } from './mock-part';
import { Rich, plain } from './rich-text';

/**
 * How to use something new, on a pretend screen drawn from data
 * (lib/changelog/types.ts). For each step a fingertip goes to the right place,
 * taps or types, and says what happens. The next step waits for "Next", so
 * nobody has to read against the clock.
 *
 * With "reduce motion" on, nothing moves: the place is ringed and what
 * happens is there from the start.
 */

type Phase = 'start' | 'move' | 'press' | 'after';

const MS = { start: 500, move: 700, press: 450, letter: 50 };

export function GuidePlayer({ steps }: { steps: GuideStep[] }) {
  const root = useRef<HTMLDivElement>(null);
  const seen = useSeen(root);
  const [at, setAt] = useState(0);
  /** Goes up each time a step is shown, so the same one can be shown again. */
  const [take, setTake] = useState(0);
  const last = at === steps.length - 1;

  const go = (to: number) => {
    setAt(to);
    setTake((t) => t + 1);
    // Picked from the list under a tall picture, it would play out of sight.
    root.current?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="flex flex-col gap-3">
      <div ref={root}>
        <MockWindow key={take} steps={steps} at={at} playing={seen} />
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={at === 0}
          onClick={() => go(at - 1)}
          className={`${buttonStyle(false)} max-w-36 px-5`}
        >
          Back
        </button>
        <p
          aria-live="polite"
          className="flex-1 text-center text-muted-foreground text-sm tabular-nums"
        >
          {at + 1} of {steps.length}
          <span className="sr-only">
            : {plain(steps[at]?.title ?? '')}. {plain(steps[at]?.result ?? '')}
          </span>
        </p>
        <button
          type="button"
          onClick={() => go(last ? 0 : at + 1)}
          className={`${buttonStyle(!last)} max-w-36 px-5`}
        >
          {last ? 'Again' : 'Next'}
        </button>
      </div>
      <ol className="flex flex-col">
        {steps.map((step, i) => (
          <li key={step.title}>
            <button
              type="button"
              aria-current={i === at ? 'step' : undefined}
              onClick={() => go(i)}
              className={cn(
                'flex min-h-11 w-full items-start gap-3.5 rounded-xl px-3 py-2 text-left hover:bg-accent',
                i !== at && 'text-muted-foreground'
              )}
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full font-semibold text-sm tabular-nums',
                  i === at
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary'
                )}
              >
                {i + 1}
              </span>
              <span className="min-w-0 pt-px [overflow-wrap:anywhere]">
                <Rich text={step.title} />
                <span className="sr-only">. {plain(step.result)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * True from the first time what gets tapped can be seen, clear of the bar at
 * the foot of a phone. Any sooner, and it has played before you scroll to it.
 */
function useSeen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const target = ref.current?.querySelector('[data-target]') ?? ref.current;
    if (!target) {
      return;
    }
    const look = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setSeen(true);
          look.disconnect();
        }
      },
      { threshold: 0.6, rootMargin: '0px 0px -96px' }
    );
    look.observe(target);
    return () => look.disconnect();
  }, [ref]);
  return seen;
}

const targetOf = (step: GuideStep) => step.screen.find((el) => el.target);

/** What gets typed, when the step is to type something. */
const typedIn = (step: GuideStep): string => {
  const target = targetOf(step);
  return step.action === 'type' && target?.kind === 'input'
    ? (target.value ?? '')
    : '';
};

/** Where a step has got to, from the pointer setting off to what it did. */
function useTimeline(step: GuideStep, playing: boolean) {
  const [phase, setPhase] = useState<Phase>('start');
  const [letters, setLetters] = useState(0);
  const whole = typedIn(step).length;

  useEffect(() => {
    if (!playing || phase === 'after') {
      return;
    }
    if (isCalm()) {
      setLetters(whole);
      setPhase('after');
      return;
    }
    const typing = phase === 'press' && letters < whole;
    const next: Record<Exclude<Phase, 'after'>, Phase> = {
      start: targetOf(step) ? 'move' : 'after',
      move: 'press',
      press: 'after',
    };
    const wait = setTimeout(
      () => (typing ? setLetters((n) => n + 1) : setPhase(next[phase])),
      typing ? MS.letter : MS[phase]
    );
    return () => clearTimeout(wait);
  }, [phase, letters, whole, playing, step]);

  return { phase, letters };
}

const PLACES: Record<Exclude<GuideSurface, 'dashboard'>, string> = {
  website: 'wearekept.co.uk',
  assistant: 'ChatGPT or Claude',
  gmail: 'Gmail',
  calendar: 'Google Calendar',
  phone: 'Your phone',
};

const placeOf = (step: GuideStep): string => {
  if (step.surface === 'dashboard') {
    return step.nav ?? 'Kept';
  }
  return step.surface === 'website' && step.path.startsWith('/')
    ? `${PLACES.website}${step.path === '/' ? '' : step.path}`
    : PLACES[step.surface];
};

/** Drawn, not real, and hidden from a screen reader: the list says the same. */
function MockWindow({
  steps,
  at,
  playing,
}: { steps: GuideStep[]; at: number; playing: boolean }) {
  const step = steps[at] as GuideStep;
  const { phase, letters } = useTimeline(step, playing);
  const frame = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const moves = step.action !== 'look' && targetOf(step) !== undefined;

  useLayoutEffect(() => {
    const box = frame.current?.getBoundingClientRect();
    const target = frame.current
      ?.querySelector('[data-target]')
      ?.getBoundingClientRect();
    if (!box) {
      return;
    }
    setPointer(
      phase === 'start' || !target
        ? { x: box.width * 0.8, y: box.height * 0.8 }
        : {
            x: target.left - box.left + Math.min(target.width / 2, 72),
            y: target.top - box.top + target.height / 2,
          }
    );
  }, [phase]);

  return (
    <div
      ref={frame}
      aria-hidden
      className={cn(
        '@container relative overflow-hidden rounded-2xl border bg-background shadow-sm',
        step.surface === 'phone' && 'mx-auto max-w-80 rounded-[2rem]'
      )}
    >
      <div className="flex min-h-11 items-center gap-2 border-b bg-muted/60 px-4 text-muted-foreground text-sm">
        {step.surface === 'website' && <LockIcon className="size-4 shrink-0" />}
        <span className="truncate">{placeOf(step)}</span>
      </div>
      <div className="flex">
        {step.surface === 'dashboard' && <MiniMenu now={step.nav} />}
        {/* Every step lies in the same place, so the tallest sets the height
            and nothing under it moves when you press Next. */}
        <div className="grid min-w-0 flex-1">
          {steps.map((s, i) => (
            <Screen
              key={s.title}
              step={s}
              on={i === at}
              phase={phase}
              typed={typedIn(s).slice(0, letters)}
            />
          ))}
        </div>
      </div>
      {moves && pointer && (
        // A round fingertip, which is as true of a phone as of a mouse.
        <span
          className={cn(
            '-m-4 pointer-events-none absolute top-0 left-0 size-8 rounded-full border-2 border-foreground/50 bg-foreground/15 transition-[translate,opacity,scale,background-color] ease-in-out motion-reduce:hidden',
            phase === 'press' && 'scale-75 bg-foreground/35',
            phase === 'after' && 'opacity-0'
          )}
          style={{
            // Not `transform`: the press makes it smaller, and would shrink
            // the way there with it.
            translate: `${pointer.x}px ${pointer.y}px`,
            transitionDuration: `${MS.move}ms, 300ms, 150ms, 150ms`,
          }}
        />
      )}
    </div>
  );
}

function Screen({
  step,
  on,
  phase,
  typed,
}: { step: GuideStep; on: boolean; phase: Phase; typed: string }) {
  const lit = phase === 'press' || phase === 'after';
  const title = step.screen.findIndex((el) => el.kind === 'heading');
  return (
    <div
      className={cn(
        'col-start-1 row-start-1 flex min-w-0 flex-col gap-5 p-4',
        on ? 'animate-appear' : 'invisible'
      )}
    >
      <div className="flex flex-wrap gap-x-2 gap-y-3">
        {step.screen.map((el, i) => (
          <div
            key={i}
            data-target={(on && el.target) || undefined}
            className={cn(
              'max-w-full rounded-xl outline-offset-3 transition-[outline-color,scale] duration-200',
              // Buttons go side by side, everything else has a line of its own.
              el.kind !== 'button' && el.kind !== 'badge' && 'w-full',
              el.target && 'outline-2 outline-transparent',
              el.target && on && lit && 'outline-ring',
              el.target && on && phase === 'press' && 'scale-[0.98]'
            )}
          >
            <MockPart
              el={el}
              under={i > title}
              typed={
                on && el.target && step.action === 'type' ? typed : undefined
              }
            />
          </div>
        ))}
      </div>
      <div
        className={cn(
          'flex items-start gap-2.5 rounded-xl bg-good-tint px-4 py-3 text-good-ink text-sm transition duration-300',
          on && phase === 'after' ? 'opacity-100' : 'translate-y-2 opacity-0'
        )}
      >
        <CheckIcon className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0">
          <Rich text={step.result} />
        </span>
      </div>
    </div>
  );
}

const ALL_PAGES = [...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)];

/** The menu, small: the four main pages, and the one this happens on. */
function MiniMenu({ now }: { now?: string }) {
  const other = ALL_PAGES.find((p) => p.title === now);
  const pages =
    other && !MAIN_NAV.includes(other) ? [...MAIN_NAV, other] : MAIN_NAV;
  return (
    <div className="@xl:flex hidden w-40 shrink-0 flex-col gap-0.5 bg-sidebar p-2.5 text-sidebar-foreground/85 text-sm">
      <Wordmark className="mx-2.5 mt-1 mb-2.5 h-5 self-start text-sidebar-accent-foreground" />
      {pages.map((page) => (
        <p
          key={page.title}
          className={cn(
            'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 leading-tight',
            page.title === now &&
              'bg-sidebar-accent text-sidebar-accent-foreground'
          )}
        >
          <page.icon className="size-4 shrink-0 opacity-80" />
          {page.title}
        </p>
      ))}
    </div>
  );
}
