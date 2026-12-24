import type { UnknownCardData } from '@/lib/seller-people';
import { MessageSquareIcon, PhoneIcon } from 'lucide-react';
import Link from 'next/link';
import { buttonStyle } from '../seller/button-style';

/**
 * A text from a number that is on no card. It used to show on no page at
 * all, so nobody answered. A person says whose it is: we never guess.
 */
export function UnknownCard({ number }: { number: UnknownCardData }) {
  const href = `/inbox/number/${number.threadId}`;
  return (
    <article className="rounded-2xl border bg-card p-4">
      <Link href={href} className="block">
        <span className="flex items-baseline gap-2">
          <span className="truncate font-semibold text-foreground text-lg leading-tight">
            Unknown number
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1.5 pl-2 text-muted-foreground text-sm">
            <MessageSquareIcon aria-label="Text" className="h-4 w-4" />
            {number.when}
          </span>
        </span>
        <span className="mt-1.5 line-clamp-3 block text-base text-foreground leading-snug">
          {number.line}
        </span>
        <span className="mt-1 block text-muted-foreground text-sm">
          {number.phone}
        </span>
      </Link>
      <div className="mt-3.5 flex gap-2">
        <Link href={href} className={buttonStyle(true)}>
          Whose is this?
        </Link>
        <a
          href={`tel:${number.phone.replace(/\s/g, '')}`}
          className={buttonStyle(false)}
        >
          <PhoneIcon aria-hidden className="h-[18px] w-[18px] shrink-0" />
          Call
        </a>
      </div>
    </article>
  );
}
