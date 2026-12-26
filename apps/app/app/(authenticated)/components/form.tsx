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
  /** For the whole thing, words and box: a width, a column span. */
  className?: string;
};

function Labelled({
  label,
  hint,
  className,
  children,
}: Around & {
  children: (box: { id: string; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className="mb-1.5 block font-medium text-sm">
        {label}
      </label>
      {children({ id, 'aria-describedby': hint ? `${id}-hint` : undefined })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-muted-foreground text-sm">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  className,
  ...box
}: Around & Omit<ComponentProps<'input'>, 'id' | 'className'>) {
  return (
    <Labelled label={label} hint={hint} className={className}>
      {(ids) => <input type="text" {...box} {...ids} className="field" />}
    </Labelled>
  );
}

export function AreaField({
  label,
  hint,
  className,
  rows = 3,
  ...box
}: Around & Omit<ComponentProps<'textarea'>, 'id' | 'className'>) {
  return (
    <Labelled label={label} hint={hint} className={className}>
      {(ids) => (
        <textarea
          rows={rows}
          {...box}
          {...ids}
          className="field field-sizing-content"
        />
      )}
    </Labelled>
  );
}

export function SelectField({
  label,
  hint,
  className,
  children,
  ...box
}: Around & Omit<ComponentProps<'select'>, 'id' | 'className'>) {
  return (
    <Labelled label={label} hint={hint} className={className}>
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
    <Labelled label={label} hint={hint} className={className}>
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
            aria-invalid={value.trim() !== '' && penceFrom(value) === null}
            className="field pl-8 tabular-nums"
          />
        </span>
      )}
    </Labelled>
  );
}
