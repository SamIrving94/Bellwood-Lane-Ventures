'use client';

import { SidebarTrigger } from '@repo/design-system/components/ui/sidebar';
import { cn } from '@repo/design-system/lib/utils';
import { ChevronLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { FindButton } from './find/find';

/** The page's big heading. The bar watches for it leaving the screen. */
export const PAGE_TITLE_ID = 'page-title';

/** The last page to put its heading up. */
let lastPage: string | null = null;

/**
 * What you tapped has gone with the old page, and that leaves the keyboard and
 * a screen reader nowhere. Put them at the new heading. Never on the first
 * page, which the browser reads out by itself.
 */
function startHere(heading: HTMLElement) {
  const page = window.location.pathname;
  const moved = lastPage !== null && lastPage !== page;
  lastPage = page;
  if (moved && document.activeElement === document.body) {
    heading.focus({ preventScroll: true });
  }
}

/**
 * The strip at the top of every page. The page's name is written large below
 * it, so the bar stays quiet and only says the name once that heading has
 * scrolled away. Nobody should read the same words twice.
 *
 * Buttons in a bar are measured in pixels, the size of a thumb: with large
 * text the words grow and the bar still fits across a phone.
 */
export function PageBar({
  title,
  back,
  brand = false,
  pinned = false,
  children,
}: {
  title: string;
  back?: { title: string; url: string };
  /** Home on a phone: our name stands where the title comes in. */
  brand?: boolean;
  /** No heading below, so the bar's own name is always there, and is it. */
  pinned?: boolean;
  /** The page's own buttons. */
  children?: ReactNode;
}) {
  const [scrolled, setPast] = useState(false);
  const past = scrolled || pinned;
  const Name = pinned && !brand ? 'h1' : 'p';
  const name = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new title means a new heading to watch
  useEffect(() => {
    const heading = document.getElementById(PAGE_TITLE_ID);
    if (!heading) {
      if (name.current?.tagName === 'H1') {
        startHere(name.current);
      }
      return;
    }
    startHere(heading);
    const watch = new IntersectionObserver(
      ([entry]) =>
        setPast(!entry.isIntersecting && entry.boundingClientRect.top < 100),
      { rootMargin: '-60px 0px 0px 0px' }
    );
    watch.observe(heading);
    return () => watch.disconnect();
  }, [title]);

  return (
    <header
      data-past={scrolled || undefined}
      className="group/bar sticky top-0 z-30 split:rounded-tr-none border-transparent border-b bg-background/95 split:bg-well/95 pt-[env(safe-area-inset-top)] backdrop-blur-lg transition-colors data-past:border-border md:rounded-t-xl dark:split:bg-background/95"
    >
      <div className="@container/bar relative flex h-14 items-center gap-1 px-2 md:px-4">
        {brand && (
          <span
            aria-hidden={past}
            className={cn(
              '-translate-y-1/2 absolute top-1/2 left-4 font-bold text-[1.375rem] tracking-[-0.045em] transition-opacity duration-200 md:hidden',
              past && 'opacity-0'
            )}
          >
            kept<span className="text-wax">.</span>
          </span>
        )}
        <SidebarTrigger
          aria-label="Show or hide the menu"
          className="hidden size-10 rounded-lg text-muted-foreground md:inline-flex"
        />
        {back && (
          <Link
            href={back.url}
            aria-label={`Back to ${back.title}`}
            // With no room for both, its words drop to a second line that is
            // cut off, and the arrow stays.
            className="flex h-[44px] min-w-[36px] flex-wrap content-start gap-x-0.5 overflow-hidden rounded-lg pr-2 pl-1 text-base text-link *:flex *:h-[44px] *:items-center hover:bg-accent md:h-[40px] md:pr-2.5 md:pl-1.5 md:text-muted-foreground md:text-sm md:hover:text-foreground md:*:h-[40px]"
          >
            <span>
              <ChevronLeftIcon
                aria-hidden
                className="size-[24px] md:mr-0.5 md:size-[18px]"
              />
            </span>
            <span className="whitespace-nowrap">{back.title}</span>
          </Link>
        )}
        <Name
          ref={name}
          tabIndex={pinned ? -1 : undefined}
          aria-hidden={!past}
          className={cn(
            'min-w-0 flex-1 truncate font-semibold text-base outline-none transition-[opacity,translate] duration-200',
            back ? 'pl-1 md:ml-1 md:border-l md:pl-3' : 'pl-2 md:pl-1',
            // With large text there is no room for it beside the buttons. When
            // it is the page's only heading, a screen reader still hears it.
            (back || children) &&
              (pinned ? '@max-[17rem]/bar:sr-only' : '@max-[17rem]/bar:hidden'),
            past ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
          )}
        >
          {title}
        </Name>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {children}
          <FindButton className="md:hidden" />
        </div>
      </div>
    </header>
  );
}
