import { glued } from '@/lib/words';
import type { ReactNode } from 'react';

/** Something that is on or off, the whole line of it a tap. */
export function SwitchRow({
  title,
  hint,
  on,
  onChange,
  disabled,
}: {
  title: string;
  /** What being on does. */
  hint?: ReactNode;
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-[4.25rem] cursor-pointer items-center gap-4 border-t px-5 py-3 first:border-t-0 hover:bg-accent/50 has-disabled:cursor-default has-disabled:hover:bg-transparent">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-base leading-snug">
          {title}
        </span>
        {hint && (
          <span className="mt-0.5 block text-muted-foreground text-sm">
            {glued(hint)}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="switch"
      />
    </label>
  );
}
