'use client';

import type { SellerPerson } from '@/lib/seller-people';
import { cn } from '@repo/design-system/lib/utils';
import { CalendarIcon, CheckIcon } from 'lucide-react';
import { buttonStyle } from '../seller/button-style';
import { useSellerSheet } from '../seller/seller-sheet';

/**
 * What happens next with this seller, straight under the last message: read
 * it, answer it, or say it is dealt with. `key` it on the words, so a new
 * next step slides in and is seen.
 */
export function NextStrip({
  seller,
  next,
  waiting,
}: {
  seller: SellerPerson;
  /** "Call, tomorrow, 10am". */
  next: string;
  /** They need a person now. */
  waiting: boolean;
}) {
  const ask = useSellerSheet();
  return (
    <div
      data-tour="next"
      className={cn(
        'flex animate-rise flex-wrap items-center gap-x-3 rounded-2xl border py-1.5 pr-1.5 pl-4',
        waiting ? 'border-warn-line bg-warn-soft' : 'bg-secondary/60'
      )}
    >
      <p className="flex min-w-0 flex-1 basis-40 gap-3 py-2 leading-snug">
        <CalendarIcon
          aria-hidden
          className="mt-0.5 size-[1.125rem] shrink-0 text-muted-foreground"
        />
        <span className="min-w-0">
          <span className="font-semibold">Next:</span> {next}
        </span>
      </p>
      <div className="ml-auto flex shrink-0">
        <button
          type="button"
          onClick={() => ask({ seller })}
          className={cn(buttonStyle(false), 'px-4')}
        >
          <CheckIcon aria-hidden className="size-[1.125rem]" />
          Done
        </button>
      </div>
    </div>
  );
}
