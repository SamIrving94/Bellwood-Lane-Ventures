import type { Tone } from '@/lib/tone';
import { cn } from '@repo/design-system/lib/utils';
import type { ReactNode } from 'react';

/**
 * Good news, bad news, and what to be careful of, in one set of colours. The
 * words always say it too, so nobody has to tell the colours apart.
 */

const PILLS: Record<Tone, string> = {
  good: 'bg-good-tint text-good-ink',
  info: 'bg-info-tint text-info-ink',
  warn: 'bg-warn-tint text-warn-ink',
  bad: 'bg-bad-tint text-bad-ink',
  quiet: 'bg-muted text-muted-foreground',
};

/** One or two words beside a name: "Talking", "76 Strong". */
export function Pill({
  tone,
  className,
  children,
}: { tone: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-baseline gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium text-sm',
        PILLS[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const NOTES: Record<Tone, string> = {
  good: 'border-good-line bg-good-soft',
  info: 'border-info-line bg-info-soft',
  warn: 'border-warn-line bg-warn-soft',
  bad: 'border-bad-line bg-bad-soft',
  quiet: 'bg-muted/50',
};

/** The answer, or a warning: a line in bold, and a sentence or two under it. */
export function Note({
  tone = 'quiet',
  title,
  live = false,
  className,
  children,
}: {
  tone?: Tone;
  title: string;
  /** It changes as somebody types, so a screen reader says it again. */
  live?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role={live ? 'status' : undefined}
      className={cn('rounded-xl border px-4 py-3', NOTES[tone], className)}
    >
      <p className="font-semibold text-base">{title}</p>
      {children && (
        <div className="mt-0.5 text-sm tabular-nums">{children}</div>
      )}
    </div>
  );
}
