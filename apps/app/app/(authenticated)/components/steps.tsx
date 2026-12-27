import { glued } from '@/lib/words';
import type { ReactNode } from 'react';

/** How to do something, one step at a time. */
export function Steps({
  steps,
}: { steps: { title?: string; text: ReactNode }[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {steps.map((step, i) => (
        <li key={step.title ?? i} className="flex gap-3.5">
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary font-semibold text-sm tabular-nums"
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            {step.title && (
              <p className="font-semibold text-base leading-[max(1.4em,--spacing(7))]">
                {step.title}
              </p>
            )}
            <div
              className={
                step.title ? 'text-base text-muted-foreground' : 'text-base'
              }
            >
              {glued(step.text)}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
