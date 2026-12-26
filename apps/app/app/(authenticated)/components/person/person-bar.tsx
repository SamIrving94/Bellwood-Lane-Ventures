'use client';

import { type SellerTab, detailsPath, threadPath } from '@/lib/seller-people';
import { SidebarTrigger } from '@repo/design-system/components/ui/sidebar';
import { cn } from '@repo/design-system/lib/utils';
import { ChevronLeftIcon } from 'lucide-react';
import Link, { useLinkStatus } from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { remember } from './remember';

/**
 * The top of a person's page: who it is, the way back, and Call. A seller has
 * two halves, what was said and what we know, and this bar is the same over
 * both, so moving between them moves nothing else.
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
        'flex size-11 shrink-0 items-center justify-center rounded-xl text-link hover:bg-accent md:text-muted-foreground md:hover:text-foreground',
        className
      )}
    >
      <ChevronLeftIcon aria-hidden className="size-6.5 md:size-5" />
    </button>
  );
}

function TabText({ active, children }: { active: boolean; children: string }) {
  const { pending } = useLinkStatus();
  const on = active || pending;
  return (
    <span
      className={cn(
        'relative flex h-11 items-center justify-center px-1 text-base transition-colors',
        'after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-primary after:transition-[opacity,scale] after:duration-200',
        on
          ? 'font-semibold text-foreground'
          : 'font-medium text-muted-foreground after:scale-x-50 after:opacity-0 group-hover:text-foreground'
      )}
    >
      {children}
    </span>
  );
}

/** The two halves of a seller. `replace`, so Back still leaves the seller. */
function Tabs({ dealId, tab }: { dealId: string; tab: SellerTab }) {
  const tabs = [
    { key: 'messages', title: 'Messages', href: threadPath(dealId) },
    { key: 'details', title: 'Details', href: detailsPath(dealId) },
  ] as const;
  return (
    <nav
      aria-label="This seller"
      className="-mt-1 order-last flex w-full gap-2 md:order-none md:mt-0 md:mr-2 md:w-auto md:gap-6 md:self-end"
    >
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          replace
          aria-current={t.key === tab ? 'page' : undefined}
          className="group flex-1 rounded-lg outline-offset-[-2px] md:flex-none"
        >
          <TabText active={t.key === tab}>{t.title}</TabText>
        </Link>
      ))}
    </nav>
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
  useEffect(() => {
    if (dealId && name) {
      remember(dealId, { name, under });
    }
  }, [dealId, name, under]);

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-lg md:rounded-t-xl">
      <div className="flex min-h-16 flex-wrap items-center gap-x-1 px-2 md:flex-nowrap md:gap-x-2 md:px-4">
        <SidebarTrigger
          aria-label="Show or hide the menu"
          className="hidden size-10 rounded-lg text-muted-foreground md:inline-flex"
        />
        <BackButton />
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
        {dealId && <Tabs dealId={dealId} tab={tab} />}
        {action && <div className="ml-1 flex min-w-24 shrink-0">{action}</div>}
      </div>
    </header>
  );
}
