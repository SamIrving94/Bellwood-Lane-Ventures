'use client';

import type {
  BadgeTone,
  GuideStep,
  GuideSurface,
  MockElement,
} from '@/lib/changelog/types';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import { Input } from '@repo/design-system/components/ui/input';
import { cn } from '@repo/design-system/lib/utils';
import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Rich, plain } from './rich-text';

/**
 * The animated walk-through. Each step is drawn from data (see
 * lib/changelog/types.ts): a mock window built from the real design-system
 * parts, a pointer that moves to the step's target, clicks or types, and the
 * result sliding in. Then the next step.
 *
 * Plays on its own once; pause, step back and forward, or pick a step from
 * the list. With "reduce motion" set on the device it never animates: each
 * step shows its target ringed and its result at once.
 */

type Phase = 'enter' | 'move' | 'press' | 'result';

const TIMING = {
  enter: 450,
  move: 750,
  press: 450,
  perChar: 55,
  hold: 2800,
} as const;

/** Sidebar items shown in the mock window; the step's own item is added. */
const MINI_NAV = [
  'Today',
  'Pipeline',
  'Scout',
  'Auctions',
  'Marketing',
  'Settings',
];

const SURFACE_LABEL: Record<GuideSurface, string> = {
  dashboard: 'Kept dashboard',
  website: 'wearekept.co.uk',
  assistant: 'ChatGPT or Claude',
  gmail: 'Gmail',
  calendar: 'Google Calendar',
  phone: 'Phone',
};

const TONE: Record<BadgeTone, string> = {
  green:
    'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  amber: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  red: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
  grey: 'bg-muted text-muted-foreground',
  blue: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
};

const usePrefersReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
};

const targetOf = (step: GuideStep): MockElement | undefined =>
  step.screen.find((el) => el.target);

const typedValue = (step: GuideStep): string => {
  const t = targetOf(step);
  return step.action === 'type' && t?.kind === 'input' ? (t.value ?? '') : '';
};

const addressOf = (step: GuideStep): string => {
  if (step.surface === 'website' && step.path.startsWith('/')) {
    return `wearekept.co.uk${step.path}`;
  }
  return step.path;
};

export function GuidePlayer({ steps }: { steps: GuideStep[] }) {
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('enter');
  const [typed, setTyped] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [finished, setFinished] = useState(false);

  const frameRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

  const step = steps[index];
  const value = step ? typedValue(step) : '';
  const hasTarget = step ? targetOf(step) !== undefined : false;

  const goTo = useCallback(
    (next: number) => {
      setIndex(Math.max(0, Math.min(steps.length - 1, next)));
      setPhase('enter');
      setTyped(0);
      setFinished(false);
    },
    [steps.length]
  );

  // Reduced motion: no timeline, everything for the step at once.
  useEffect(() => {
    if (reduced) {
      setPlaying(false);
      setPhase('result');
      setTyped(Number.POSITIVE_INFINITY);
    }
  }, [reduced]);

  // The timeline for one step.
  useEffect(() => {
    if (reduced || !playing || !step) {
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    if (phase === 'enter') {
      timer = setTimeout(
        () => setPhase(hasTarget ? 'move' : 'result'),
        TIMING.enter
      );
    } else if (phase === 'move') {
      timer = setTimeout(() => setPhase('press'), TIMING.move);
    } else if (phase === 'press') {
      if (value && typed < value.length) {
        timer = setTimeout(() => setTyped((n) => n + 1), TIMING.perChar);
      } else {
        timer = setTimeout(() => setPhase('result'), TIMING.press);
      }
    } else if (index < steps.length - 1) {
      timer = setTimeout(() => goTo(index + 1), TIMING.hold);
    } else {
      timer = setTimeout(() => {
        setPlaying(false);
        setFinished(true);
      }, TIMING.hold);
    }
    return () => clearTimeout(timer);
  }, [
    phase,
    playing,
    reduced,
    step,
    hasTarget,
    value,
    typed,
    index,
    steps.length,
    goTo,
  ]);

  // Where the pointer should be: the target's middle, inside the frame.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new step renders a new target element, so re-measure on `index` too
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const target = targetRef.current;
    if (!frame) {
      return;
    }
    const f = frame.getBoundingClientRect();
    if (phase === 'enter' || !target) {
      setPointer((p) => p ?? { x: f.width - 40, y: f.height - 30 });
      return;
    }
    const t = target.getBoundingClientRect();
    setPointer({
      x: Math.min(t.left - f.left + Math.min(t.width / 2, 60), f.width - 20),
      y: t.top - f.top + t.height / 2,
    });
  }, [phase, index]);

  if (!step) {
    return null;
  }

  const showPointer = !reduced && hasTarget && step.action !== 'look';
  const pressed = phase === 'press' || phase === 'result';
  const nav =
    step.surface === 'dashboard' && step.nav && !MINI_NAV.includes(step.nav)
      ? [...MINI_NAV.slice(0, 5), step.nav]
      : MINI_NAV;

  return (
    <div className="space-y-4">
      {/* The mock window. Hidden from screen readers: the step list below says the same. */}
      <div
        ref={frameRef}
        aria-hidden="true"
        className="relative overflow-hidden rounded-xl border bg-background shadow-sm"
      >
        <div className="flex items-center gap-2 border-b bg-muted/50 px-3 py-2">
          <span className="flex gap-1">
            <span className="size-2.5 rounded-full bg-red-400/70" />
            <span className="size-2.5 rounded-full bg-amber-400/70" />
            <span className="size-2.5 rounded-full bg-emerald-400/70" />
          </span>
          <span className="ml-2 truncate rounded-md bg-background px-2 py-0.5 font-mono text-muted-foreground text-xs">
            {SURFACE_LABEL[step.surface]}
            {step.surface === 'dashboard'
              ? ` · ${step.path}`
              : ` · ${addressOf(step)}`}
          </span>
        </div>

        <div className="flex min-h-[300px]">
          {step.surface === 'dashboard' ? (
            <div className="hidden w-36 shrink-0 space-y-1 border-r bg-muted/30 p-3 sm:block">
              <p className="mb-2 font-semibold text-sm">
                kept<span className="text-wax">.</span>
              </p>
              {nav.map((item) => (
                <div
                  key={item}
                  className={cn(
                    'rounded-md px-2 py-1 text-xs transition-colors duration-300',
                    item === step.nav
                      ? 'bg-primary font-medium text-primary-foreground'
                      : 'text-muted-foreground'
                  )}
                >
                  {item}
                </div>
              ))}
            </div>
          ) : null}

          <div
            key={index}
            className={cn(
              'flex-1 space-y-3 p-4 pb-20 transition-all duration-500',
              phase === 'enter' && !reduced
                ? 'translate-y-1 opacity-0'
                : 'translate-y-0 opacity-100'
            )}
          >
            {step.screen.map((el, i) => (
              <div
                key={i}
                ref={el.target ? targetRef : undefined}
                className={cn(
                  'relative rounded-md transition-all duration-300',
                  el.target &&
                    (pressed || reduced || step.action === 'look') &&
                    'ring-2 ring-wax ring-offset-2 ring-offset-background',
                  el.target &&
                    phase === 'press' &&
                    step.action === 'click' &&
                    'scale-[0.97]'
                )}
              >
                <MockPart
                  el={el}
                  typed={el.target ? value.slice(0, typed) : undefined}
                  typing={el.target === true && step.action === 'type'}
                />
                {el.target &&
                phase === 'press' &&
                step.action === 'click' &&
                !reduced ? (
                  <span className="-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 left-1/2 size-10 animate-ping rounded-full bg-wax/40" />
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {/* The result slides up from the bottom of the window. */}
        <div
          className={cn(
            'absolute inset-x-3 bottom-3 flex items-start gap-2 rounded-lg border bg-forest px-3 py-2 text-sm text-white shadow-lg transition-all duration-500',
            phase === 'result'
              ? 'translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-4 opacity-0'
          )}
        >
          <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" />
          <span>
            <Rich text={step.result} />
          </span>
        </div>

        {showPointer && pointer ? (
          <svg
            className="pointer-events-none absolute top-0 left-0 z-10 drop-shadow transition-transform ease-in-out"
            style={{
              transform: `translate(${pointer.x}px, ${pointer.y}px)`,
              transitionDuration: `${TIMING.move}ms`,
            }}
            width="22"
            height="22"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              d="M4 2l16 9-7 2-3 7z"
              fill="white"
              stroke="black"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
          aria-label="Previous step"
        >
          <ChevronLeftIcon className="size-4" />
        </Button>
        {reduced ? null : finished ? (
          <Button
            size="sm"
            onClick={() => {
              goTo(0);
              setPlaying(true);
            }}
          >
            <RotateCcwIcon className="mr-1 size-4" /> Play again
          </Button>
        ) : (
          <Button size="sm" onClick={() => setPlaying((p) => !p)}>
            {playing ? (
              <>
                <PauseIcon className="mr-1 size-4" /> Pause
              </>
            ) : (
              <>
                <PlayIcon className="mr-1 size-4" /> Play
              </>
            )}
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => goTo(index + 1)}
          disabled={index === steps.length - 1}
          aria-label="Next step"
        >
          <ChevronRightIcon className="size-4" />
        </Button>
        <span className="ml-1 text-muted-foreground text-sm" aria-live="polite">
          Step {index + 1} of {steps.length}: {plain(step.title)}
        </span>
      </div>

      {/* The same steps as text: readable, printable, and what screen readers get. */}
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={`${i}-${s.title}`}>
            <button
              type="button"
              onClick={() => {
                goTo(i);
                setPlaying(false);
                if (reduced) {
                  setPhase('result');
                }
              }}
              className={cn(
                'flex w-full gap-3 rounded-lg border p-3 text-left transition-colors',
                i === index ? 'border-wax bg-wax/5' : 'hover:bg-muted/50'
              )}
            >
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full font-semibold text-xs',
                  i === index
                    ? 'bg-wax text-white'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                {i + 1}
              </span>
              <span className="space-y-1">
                <span className="block font-medium">
                  <Rich text={s.title} />
                </span>
                <span className="block text-muted-foreground text-sm">
                  <Rich text={s.result} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** One mocked part, drawn with the real design-system pieces. Not interactive. */
function MockPart({
  el,
  typed,
  typing,
}: {
  el: MockElement;
  typed?: string;
  typing: boolean;
}) {
  switch (el.kind) {
    case 'heading':
      return <p className="font-semibold text-lg">{el.text}</p>;
    case 'text':
      return (
        <p className="text-muted-foreground text-sm">
          <Rich text={el.text} />
        </p>
      );
    case 'button':
      return (
        <Button
          tabIndex={-1}
          size="sm"
          className="pointer-events-none"
          variant={
            el.variant === 'outline'
              ? 'outline'
              : el.variant === 'danger'
                ? 'destructive'
                : 'default'
          }
        >
          {el.label}
        </Button>
      );
    case 'input':
      return (
        <div className="space-y-1">
          <p className="font-medium text-xs">{el.label}</p>
          <div className="relative">
            <Input
              tabIndex={-1}
              readOnly
              className="pointer-events-none"
              value={typing ? (typed ?? '') : (el.value ?? '')}
              placeholder={el.placeholder}
            />
            {typing &&
            typed !== undefined &&
            typed.length < (el.value?.length ?? 0) ? (
              <span
                className="-translate-y-1/2 absolute top-1/2 h-4 w-px animate-pulse bg-foreground"
                style={{ left: `${0.75 + typed.length * 0.5}rem` }}
              />
            ) : null}
          </div>
        </div>
      );
    case 'tabs':
      return (
        <div className="inline-flex rounded-lg bg-muted p-1">
          {el.items.map((item, i) => (
            <span
              key={item}
              className={cn(
                'rounded-md px-3 py-1 text-xs',
                i === (el.active ?? 0)
                  ? 'bg-background font-medium shadow-sm'
                  : 'text-muted-foreground'
              )}
            >
              {item}
            </span>
          ))}
        </div>
      );
    case 'row':
      return (
        <div className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
          {el.cells.map((cell, i) => (
            <span
              key={`${i}-${cell}`}
              className={cn(
                'truncate',
                i === 0 ? 'flex-1 font-medium' : 'text-muted-foreground'
              )}
            >
              {cell}
            </span>
          ))}
          {el.badge ? (
            <Badge
              variant="outline"
              className={cn('border-transparent', TONE[el.tone ?? 'grey'])}
            >
              {el.badge}
            </Badge>
          ) : null}
        </div>
      );
    case 'badge':
      return (
        <Badge
          variant="outline"
          className={cn('border-transparent', TONE[el.tone ?? 'grey'])}
        >
          {el.label}
        </Badge>
      );
    case 'card':
      return (
        <div className="rounded-lg border bg-card p-3">
          <p className="font-medium text-sm">{el.title}</p>
          {el.text ? (
            <p className="text-muted-foreground text-xs">
              <Rich text={el.text} />
            </p>
          ) : null}
        </div>
      );
    case 'checkbox':
      return (
        <div className="flex items-center gap-2 text-sm">
          <span
            className={cn(
              'flex size-4 items-center justify-center rounded border',
              el.checked
                ? 'border-primary bg-primary text-primary-foreground'
                : ''
            )}
          >
            {el.checked ? '✓' : ''}
          </span>
          {el.label}
        </div>
      );
    case 'stat':
      return (
        <div className="rounded-lg border p-3">
          <p className="text-muted-foreground text-xs">{el.label}</p>
          <p className="font-semibold text-xl">{el.value}</p>
        </div>
      );
    default:
      return null;
  }
}
