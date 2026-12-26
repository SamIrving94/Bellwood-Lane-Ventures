'use client';

import { cn } from '@repo/design-system/lib/utils';
import { EllipsisIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { PopUp } from './pop-up';

/**
 * The three dots: what else can be done with this one. For what is needed
 * now and then, so the page keeps only the buttons that matter every time.
 */
export function MoreButton({
  label,
  title,
  hint,
  className,
  children,
}: {
  /** Said out loud: "More for Hazel Finch". */
  label: string;
  title: string;
  hint?: ReactNode;
  className?: string;
  /** The choices. Each one puts the list away before it does anything. */
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        data-press
        onClick={() => setOpen(true)}
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground',
          className
        )}
      >
        <EllipsisIcon aria-hidden className="size-5" />
      </button>
      <PopUp open={open} onClose={close} title={title} hint={hint}>
        <div className="flex flex-col gap-2">{children(close)}</div>
      </PopUp>
    </>
  );
}
