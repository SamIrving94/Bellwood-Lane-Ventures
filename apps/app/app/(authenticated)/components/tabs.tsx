'use client';

import { cn } from '@repo/design-system/lib/utils';
import Link, { useLinkStatus } from 'next/link';
import { type MouseEvent, useEffect, useRef } from 'react';
import { useFadeEnds } from './fade-ends';

/**
 * The halves of one page: Messages and Details, or Open and Not now. The line
 * moves the moment one is tapped, before its page is here. With very large
 * text the row slides sideways, and starts at the one you are on.
 */

export type Tab = {
  key: string;
  title: string;
  href: string;
  /** How many are behind it. Nought is not worth saying. */
  count?: number;
};

function TabText({ tab, active }: { tab: Tab; active: boolean }) {
  const { pending } = useLinkStatus();
  const on = active || pending;
  return (
    <span
      className={cn(
        'relative flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap px-1 text-base transition-colors',
        'after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-primary after:transition-[opacity,scale] after:duration-200',
        on
          ? 'font-semibold text-foreground'
          : 'font-medium text-muted-foreground after:scale-x-50 after:opacity-0 group-hover:text-foreground'
      )}
    >
      {tab.title}
      {tab.count ? (
        <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">
          {tab.count}
        </span>
      ) : null}
    </span>
  );
}

/** A click that asks for a new window is the browser's to answer. */
const isPlain = (e: MouseEvent) =>
  !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

export function Tabs({
  label,
  tabs,
  now,
  replace = false,
  onGo,
  className,
}: {
  /** What they are the halves of: "This seller". */
  label: string;
  tabs: readonly Tab[];
  now: string;
  /** Back leaves the page, and does not walk through its tabs. */
  replace?: boolean;
  /** The page changes by itself, and keeps what is on it until it can. */
  onGo?: (tab: Tab) => void;
  className?: string;
}) {
  const row = useRef<HTMLElement>(null);
  useFadeEnds(row);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another tab is another place to slide to
  useEffect(() => {
    row.current
      ?.querySelector('[aria-current]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [now]);

  return (
    <nav
      ref={row}
      data-tour="tabs"
      aria-label={label}
      className={cn('scrollbar-none flex gap-2 overflow-x-auto', className)}
    >
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          replace={replace}
          onClick={(e) => {
            if (onGo && isPlain(e)) {
              e.preventDefault();
              onGo(t);
            }
          }}
          aria-current={t.key === now ? 'page' : undefined}
          className="group flex-auto shrink-0 rounded-lg outline-offset-[-2px] md:flex-none"
        >
          <TabText tab={t} active={t.key === now} />
        </Link>
      ))}
    </nav>
  );
}
