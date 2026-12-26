'use client';

import { type SellerTab, detailsPath, threadPath } from '@/lib/seller-people';
import { cn } from '@repo/design-system/lib/utils';
import { ChevronLeftIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { QUIET_BUTTON } from '../seller/button-style';
import { useOnScreen } from '../seller/on-screen';
import { Tabs } from '../tabs';
import { BAR_OVER_BOTH } from './halves';
import { remember } from './remember';
import { SellerLink } from './seller-link';

/**
 * The top of a person's page: who it is, the way back, and Call. A seller has
 * two halves, what was said and what we know. On a phone they are two tabs
 * under this bar, so moving between them moves nothing else. With room for
 * both there is nothing to move between, and in the Inbox, where the list has
 * that room, one quiet button opens the details.
 */

/**
 * Back to where they came from: Home, the board or the Inbox. Opened from a
 * phone alert there is nowhere to go back to, so it goes Home.
 */
export function BackButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Back"
      data-press
      onClick={() =>
        window.history.length > 1 ? router.back() : router.push('/')
      }
      className={cn(
        'flex size-[44px] shrink-0 items-center justify-center rounded-xl text-link hover:bg-accent md:text-muted-foreground md:hover:text-foreground',
        className
      )}
    >
      <ChevronLeftIcon aria-hidden className="size-[26px] md:size-[20px]" />
    </button>
  );
}

/** The two halves of a seller. `replace`, so Back still leaves the seller. */
function Halves({ dealId, tab }: { dealId: string; tab: SellerTab }) {
  return (
    <Tabs
      label="This seller"
      now={tab}
      replace
      tabs={[
        { key: 'messages', title: 'Messages', href: threadPath(dealId) },
        { key: 'details', title: 'Details', href: detailsPath(dealId) },
      ]}
      className="-mt-1 order-last both:hidden split:hidden w-full md:order-none md:mt-0 md:mr-2 md:w-auto md:gap-6 md:self-end"
    />
  );
}

export function PersonBar({
  dealId = null,
  tab = 'messages',
  name,
  under,
  action,
}: {
  /** Their card. Left out for somebody who has none: they get no tabs. */
  dealId?: string | null;
  tab?: SellerTab;
  /** Null while their page loads and we do not know it yet. */
  name: string | null;
  /** "Talking · 9 Mill Lane, CT1 2AB". Undefined while we do not know it. */
  under: string | null | undefined;
  /** Call. */
  action?: ReactNode;
}) {
  useOnScreen(dealId);
  useEffect(() => {
    if (dealId && name) {
      remember(dealId, { name, under });
    }
  }, [dealId, name, under]);

  return (
    <header
      className={cn(
        '@container/bar sticky top-(--strip) z-30 shrink-0 border-b bg-background/95 pt-(--safe-top) backdrop-blur-lg',
        BAR_OVER_BOTH
      )}
    >
      <div className="flex min-h-16 flex-wrap items-center gap-x-1 pr-4 pl-2 split:pl-6 md:flex-nowrap md:gap-x-2 md:pr-6 md:pl-1">
        {/* On a computer the name starts where every other page does. */}
        <BackButton className="md:-mr-1.5 split:hidden md:w-9" />
        <div className="min-w-0 flex-1 py-2.5">
          {name ? (
            <h1 className="truncate font-semibold text-lg leading-snug">
              {name}
            </h1>
          ) : (
            <span
              aria-hidden
              className="mb-1 block h-5 w-36 animate-late rounded-md bg-muted"
            />
          )}
          {under && (
            <p className="truncate text-muted-foreground text-sm leading-snug">
              {under}
            </p>
          )}
          {under === undefined && (
            <span
              aria-hidden
              className="my-0.5 block h-4 w-44 max-w-full animate-late rounded-md bg-muted"
            />
          )}
        </div>
        {dealId && <Halves dealId={dealId} tab={tab} />}
        {dealId && (
          <SellerLink
            dealId={dealId}
            name={name ?? ''}
            tab="details"
            className={cn(QUIET_BUTTON, 'split:inline-flex hidden px-3')}
          >
            Details
          </SellerLink>
        )}
        {action && (
          <div
            data-tour="call"
            className="ml-1 flex @min-[16rem]/bar:min-w-24 shrink-0"
          >
            {action}
          </div>
        )}
      </div>
    </header>
  );
}
