'use client';

import { cn } from '@repo/design-system/lib/utils';
import {
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
  useId,
} from 'react';

/**
 * The boxes and choices of a form a seller fills in.
 *
 * Labels stand above the box and stay there. They used to be inside it and
 * vanish at the first letter, so half way through nobody could see which box
 * was the phone number (Baymard has watched people give up over it, and it
 * is worst for a reader with dyslexia or a shaking hand).
 */

function Problem({ id, children }: { id: string; children?: string }) {
  if (!children) {
    return null;
  }
  return (
    <p
      className="mt-2 flex items-start gap-2 font-medium text-[0.9375rem] text-destructive leading-snug"
      id={id}
    >
      <svg
        aria-hidden="true"
        className="mt-[0.15em] h-[1.05em] w-[1.05em] shrink-0"
        viewBox="0 0 16 16"
      >
        <circle cx="8" cy="8" fill="currentColor" r="8" />
        <path
          d="M8 4v5"
          stroke="#fff"
          strokeLinecap="round"
          strokeWidth="1.8"
        />
        <circle cx="8" cy="11.7" fill="#fff" r="1.1" />
      </svg>
      {children}
    </p>
  );
}

const boxClass = (problem?: string) =>
  cn(
    'mt-2 block min-h-13 w-full rounded-[4px] border bg-white px-3.5 py-3 text-[1.0625rem] text-forest outline-none transition-[border-color,box-shadow] duration-150',
    // A box that is wrong stays red with the cursor in it. It used to turn
    // green there, so the one box to put right looked like the right one.
    problem
      ? 'border-2 border-destructive focus:shadow-[0_0_0_3px_rgba(179,38,30,0.2)]'
      : 'border-edge focus:border-leaf focus:shadow-[0_0_0_3px_rgba(46,125,91,0.22)]'
  );

const LABEL = 'block font-semibold text-[1rem] text-forest leading-snug';

export function TextField({
  label,
  hint,
  problem,
  className,
  ...input
}: {
  label: string;
  hint?: string;
  problem?: string;
  className?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id'>) {
  const id = useId();
  return (
    <div className={className}>
      <label className={LABEL} htmlFor={id}>
        {label}
      </label>
      {hint && (
        <p className="t-small mt-0.5" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <input
        {...input}
        aria-describedby={
          cn(hint && `${id}-hint`, problem && `${id}-problem`) || undefined
        }
        aria-invalid={problem ? true : undefined}
        className={boxClass(problem)}
        id={id}
      />
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  );
}

/** Room to write in. */
export function TextArea({
  label,
  problem,
  ...input
}: {
  label: string;
  problem?: string;
} & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'>) {
  const id = useId();
  return (
    <div>
      <label className={LABEL} htmlFor={id}>
        {label}
      </label>
      <textarea
        {...input}
        aria-describedby={problem ? `${id}-problem` : undefined}
        aria-invalid={problem ? true : undefined}
        className={boxClass(problem)}
        id={id}
      />
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  );
}

/**
 * On a phone the answers line up in even columns. Left to wrap, they made a
 * ragged heap that is hard to scan down.
 */
const columns = (options: readonly { label: string }[]) => {
  const longest = Math.max(...options.map((o) => o.label.length));
  if (longest <= 2) {
    return 'grid-cols-5';
  }
  return longest > 24
    ? 'grid-cols-1'
    : 'grid-cols-2 [&>:last-child:nth-child(odd)]:col-span-2';
};

/**
 * One question, one answer, all of the answers showing. Real radio buttons
 * underneath, so arrow keys move between them and a screen reader says
 * "2 of 5".
 */
export function Choices({
  legend,
  options,
  value,
  onPick,
  problem,
  hideLegend = false,
}: {
  legend: string;
  options: readonly { label: string; value: string }[];
  value: string;
  onPick: (value: string) => void;
  problem?: string;
  /** When the step's own heading already asks the question. */
  hideLegend?: boolean;
}) {
  const id = useId();
  return (
    <fieldset
      aria-describedby={problem ? `${id}-problem` : undefined}
      aria-invalid={problem ? true : undefined}
      aria-required="true"
      className="m-0 min-w-0 border-0 p-0"
      role="radiogroup"
    >
      <legend
        className={cn(
          'p-0 font-semibold text-[1rem] text-forest leading-snug',
          hideLegend && 'sr-only'
        )}
      >
        {legend}
      </legend>
      <div
        className={cn(
          'grid @lg:flex @lg:flex-wrap gap-2',
          columns(options),
          !hideLegend && 'mt-2.5'
        )}
      >
        {options.map((o) => (
          <label
            className={cn(
              'flex min-h-12 cursor-pointer select-none items-center justify-center rounded-full border px-3 @lg:px-4.5 py-2 text-center text-[1.0625rem] leading-tight transition-colors duration-100',
              'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-leaf has-[:focus-visible]:outline-offset-2',
              value === o.value
                ? 'border-leaf bg-leaf text-white'
                : 'border-edge bg-white text-forest hover:border-leaf hover:bg-[#f0f6f2]',
              problem && value !== o.value && 'border-destructive'
            )}
            key={o.label}
          >
            <input
              data-bad={problem ? true : undefined}
              checked={value === o.value}
              className="sr-only"
              name={id}
              onChange={() => onPick(o.value)}
              type="radio"
              value={o.value}
            />
            {o.label}
          </label>
        ))}
      </div>
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </fieldset>
  );
}

/** The heading of a step, and how far along it is. */
export function StepHead({
  title,
  step,
  of,
  headingRef,
}: {
  title: string;
  step: number;
  of: number;
  headingRef: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <div>
      <div aria-hidden="true" className="flex gap-1.5">
        {Array.from({ length: of }, (_, i) => (
          <span
            className={cn(
              'h-1 flex-1 rounded-full transition-colors duration-300',
              i < step ? 'bg-leaf' : 'bg-hair'
            )}
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed row of bars.
            key={i}
          />
        ))}
      </div>
      <p className="t-small mt-3.5">
        Step {step} of {of}
      </p>
      <h2
        className="mt-0.5 font-bold font-serif text-[1.375rem] text-forest leading-[1.25] tracking-[-0.015em]"
        ref={headingRef}
        tabIndex={-1}
      >
        {title}
      </h2>
    </div>
  );
}

/** Something went wrong with the sending, not with an answer. */
export function SendProblem({ children }: { children: ReactNode }) {
  return (
    <div
      className="mt-5 rounded-[4px] border-2 border-destructive bg-white p-4 text-[1rem] text-forest leading-normal"
      role="alert"
    >
      {children}
    </div>
  );
}
