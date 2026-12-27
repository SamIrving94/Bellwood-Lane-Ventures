import { Button } from '@/components/brand';
import { Say } from '@/components/reply-time';
import { cn } from '@repo/design-system/lib/utils';
import type { ReactNode } from 'react';

/**
 * The parts more than one page is built from. Sizes and gaps live in
 * app/styles.css (`rail`, `sheet`, `t-*`); see apps/web/DESIGN.md § The parts.
 */

/** A numbered list of what happens, in order. */
export function Steps({
  steps,
}: {
  steps: ReadonlyArray<{ n: string; t: string; d: string; when?: string }>;
}) {
  return (
    <ol className="border-hair border-t">
      {steps.map((s) => (
        <li
          className="grid grid-cols-[2.25rem_1fr] gap-x-4 border-hair border-b py-6 md:grid-cols-[3rem_1fr] md:gap-x-6 md:py-7"
          key={s.n}
        >
          <span
            aria-hidden="true"
            className="font-serif text-[1.3125rem] text-body leading-[1.3]"
          >
            {Number(s.n)}
          </span>
          <div>
            <h3 className="t-sub">{s.t}</h3>
            {s.when && (
              <p className="mt-1 font-semibold text-[1rem] text-forest leading-snug">
                <Say>{s.when}</Say>
              </p>
            )}
            <p className="t-body mt-2 max-w-[62ch]">
              <Say>{s.d}</Say>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A question that opens where it stands. */
export function Fold({
  question,
  children,
}: {
  question: string;
  children: ReactNode;
}) {
  return (
    <details className="fold group border-hair border-b">
      <summary className="flex min-h-14 cursor-pointer select-none items-center justify-between gap-5 py-4 font-semibold text-[1.125rem] text-forest leading-snug hover:text-leaf">
        {question}
        <svg
          aria-hidden="true"
          className="h-5 w-5 shrink-0 text-leaf transition-transform duration-200 group-open:rotate-45"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2"
          viewBox="0 0 20 20"
        >
          <path d="M10 3v14M3 10h14" />
        </svg>
      </summary>
      <div className="t-body max-w-[60ch] pb-6">{children}</div>
    </details>
  );
}

/** The last thing on a page: what to do next. */
export function Closing({
  href,
  label = 'Send us your details',
  children,
  className,
}: {
  href: string;
  label?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'rail grid items-center gap-x-16 gap-y-7 py-16 md:py-24 lg:grid-cols-[1.1fr_0.9fr]',
        className
      )}
    >
      <h2 className="t-display">
        A real offer <span className="font-normal text-leaf">in writing.</span>
      </h2>
      <div>
        <Button className="max-sm:w-full" href={href}>
          {label}
        </Button>
        {children && <div className="t-body mt-4">{children}</div>}
      </div>
    </section>
  );
}
