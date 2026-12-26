'use client';

import type { InboxRow } from '@/lib/inbox-list';
import { cn } from '@repo/design-system/lib/utils';
import {
  FileTextIcon,
  type LucideIcon,
  MailIcon,
  MessageSquareIcon,
  PhoneIncomingIcon,
} from 'lucide-react';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import type { KeyboardEvent } from 'react';
import { SellerLink } from '../components/person/seller-link';
import { ShowMore } from '../components/show-more';

const VIA: Record<InboxRow['via'], { icon: LucideIcon; label: string }> = {
  text: { icon: MessageSquareIcon, label: 'Text' },
  email: { icon: MailIcon, label: 'Email' },
  page: { icon: FileTextIcon, label: 'Form' },
  call: { icon: PhoneIncomingIcon, label: 'Call' },
};

/** This many show at first. The rest are one tap away. */
const SHOW = 25;

/** Who, when, and what was last said. */
function Words({ row, here }: { row: InboxRow; here: boolean }) {
  const { pending } = useLinkStatus();
  const via = VIA[row.via];
  return (
    <span
      className={cn(
        'block split:rounded-xl px-4 split:px-3 py-3.5 split:py-3 transition-colors',
        here || pending
          ? 'split:bg-card split:shadow-xs'
          : 'split:hover:bg-card/60'
      )}
    >
      <span className="flex items-baseline gap-2">
        <span
          className={cn(
            'truncate text-base leading-snug',
            row.waiting || row.unread ? 'font-semibold' : 'font-medium'
          )}
        >
          {row.name}
        </span>
        {row.tag && (
          <span className="@min-[20rem]:inline hidden shrink-0 text-muted-foreground text-sm">
            {row.tag}
          </span>
        )}
        <span className="ml-auto shrink-0 whitespace-nowrap pl-2 text-muted-foreground text-sm">
          {row.when}
        </span>
      </span>
      <span className="mt-0.5 flex gap-2 leading-snug">
        <via.icon
          aria-label={via.label}
          className="mt-1 size-3.5 shrink-0 text-muted-foreground"
        />
        <span
          className={cn(
            'line-clamp-2 min-w-0 flex-1 break-words text-sm',
            row.failed && 'font-medium text-bad-ink',
            !(row.waiting || row.unread || row.failed) &&
              'text-muted-foreground'
          )}
        >
          {row.line}
        </span>
        {row.unread && (
          <span className="h-fit shrink-0 rounded-full bg-info-soft px-2 font-medium text-info-ink text-sm">
            New
          </span>
        )}
      </span>
    </span>
  );
}

function Row({ row }: { row: InboxRow }) {
  const here = usePathname() === row.href;
  const link = {
    'aria-current': here ? ('page' as const) : undefined,
    className:
      'block outline-offset-[-3px] hover:bg-accent/50 active:bg-accent split:rounded-xl split:bg-transparent',
  };
  return row.seller ? (
    <SellerLink {...link} dealId={row.key} name={row.name} tab="messages">
      <Words row={row} here={here} />
    </SellerLink>
  ) : (
    <Link {...link} href={row.href}>
      <Words row={row} here={here} />
    </Link>
  );
}

/** Up and down go from one person to the next. */
const onArrow = (e: KeyboardEvent<HTMLElement>) => {
  const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  const links = [...e.currentTarget.querySelectorAll('a')];
  const at = links.findIndex((a) => a === document.activeElement);
  if (by && at >= 0) {
    e.preventDefault();
    links[at + by]?.focus();
  }
};

const CARD =
  'divide-y overflow-hidden rounded-2xl border bg-card shadow-xs split:-mx-3 split:divide-y-0 split:space-y-0.5 split:overflow-visible split:rounded-none split:border-0 split:bg-transparent split:shadow-none';

export function InboxRows({
  label,
  rows,
  inFold = false,
}: {
  /** Said out loud before the list. */
  label: string;
  rows: InboxRow[];
  /** Already inside a card. */
  inFold?: boolean;
}) {
  return (
    <nav aria-label={label} onKeyDown={onArrow} className="@container">
      <ShowMore
        first={SHOW}
        what="people"
        className={inFold ? '-mx-5 split:-mx-3 divide-y border-y' : CARD}
      >
        {rows.map((r) => (
          <li key={r.key}>
            <Row row={r} />
          </li>
        ))}
      </ShowMore>
    </nav>
  );
}
