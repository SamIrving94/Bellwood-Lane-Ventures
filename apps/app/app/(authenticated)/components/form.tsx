import { penceFrom, poundsText } from '@/lib/money';
import { cn } from '@repo/design-system/lib/utils';
import { type ComponentProps, type ReactNode, useId } from 'react';

/**
 * Every form in the app is made of these: the words, the box, and a quiet
 * line under it when the box needs explaining. The look of the box itself is
 * `field` in styles.css.
 */

type Around = {
  label: ReactNode;
  /** Under the box: what to put, or what it does. */
  hint?: ReactNode;
  /** Under the box, instead, when what is in it is wrong. */
  error?: string | null;
  /** For the whole thing, words and box: a width, a column span. */
  className?: string;
};

type Box = {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
};

function Labelled({
  label,
  hint,
  error,
  className,
  children,
}: Around & { children: (box: Box) => ReactNode }) {
  const id = useId();
  const under = error || hint;
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className="mb-1.5 block font-medium text-sm">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': under ? `${id}-hint` : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {under && (
        <p
          id={`${id}-hint`}
          role={error ? 'alert' : undefined}
          className={cn(
            'mt-1.5 text-sm',
            error ? 'font-medium text-bad-ink' : 'text-muted-foreground'
          )}
        >
          {under}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...box
}: Around & Omit<ComponentProps<'input'>, 'id' | 'className'>) {
  return (
    <Labelled label={label} hint={hint} error={error} className={className}>
      {(ids) => <input type="text" {...box} {...ids} className="field" />}
    </Labelled>
  );
}

export function AreaField({
  label,
  hint,
  error,
  className,
  rows = 3,
  ...box
}: Around & Omit<ComponentProps<'textarea'>, 'id' | 'className'>) {
  return (
    <Labelled label={label} hint={hint} error={error} className={className}>
      {(ids) => (
        <textarea
          rows={rows}
          {...box}
          {...ids}
          // It grows with the words, and never starts smaller than this.
          style={{ minHeight: `calc(${rows} * 1.5em + 1.5rem)` }}
          className="field field-sizing-content"
        />
      )}
    </Labelled>
  );
}

export function SelectField({
  label,
  hint,
  error,
  className,
  children,
  ...box
}: Around & Omit<ComponentProps<'select'>, 'id' | 'className'>) {
  return (
    <Labelled label={label} hint={hint} error={error} className={className}>
      {(ids) => (
        <select {...box} {...ids} className="field">
          {children}
        </select>
      )}
    </Labelled>
  );
}

/**
 * An amount of money. Type it any way ("245000", "245k", "£245,000") and it
 * tidies itself up when you leave the box. `penceFrom` reads it for saving.
 */
export function MoneyField({
  label,
  hint,
  error,
  className,
  value,
  onChange,
  ...box
}: Around & {
  value: string;
  onChange: (text: string) => void;
} & Omit<
    ComponentProps<'input'>,
    'id' | 'className' | 'value' | 'onChange' | 'type'
  >) {
  return (
    <Labelled label={label} hint={hint} error={error} className={className}>
      {(ids) => (
        <span className="relative block">
          <span
            aria-hidden
            className="absolute inset-y-0 left-3.5 flex items-center text-muted-foreground"
          >
            £
          </span>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            {...box}
            {...ids}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={(e) => {
              const pence = penceFrom(e.target.value);
              if (pence !== null) {
                onChange(poundsText(pence));
              }
            }}
            aria-invalid={
              Boolean(error) ||
              (value.trim() !== '' && penceFrom(value) === null) ||
              undefined
            }
            className="field pl-8 tabular-nums"
          />
        </span>
      )}
    </Labelled>
  );
}
