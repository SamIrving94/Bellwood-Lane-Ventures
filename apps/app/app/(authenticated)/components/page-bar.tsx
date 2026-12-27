'use client';

import { cn } from '@repo/design-system/lib/utils';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { BackLink } from './back-link';
import { FindButton } from './find/find';
import { type PageWidth, WIDTHS } from './page-widths';
import { Wordmark } from './wordmark';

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
 * The top of a page. On a phone it is a strip: our name or the way back, the
 * page's own buttons, and Find. The page's name is written large below it, so
 * the strip only says the name once that heading has scrolled away. Nobody
 * should read the same words twice.
 *
 * A computer has no strip. The page's buttons stand on the heading's own line,
 * and the bar draws itself round them once that line has scrolled away.
 *
 * Buttons in a bar are measured in pixels, the size of a thumb: with large
 * text the words grow and the bar still fits across a phone.
 */
export function PageBar({
  title,
  back,
  brand = false,
  pinned = false,
  waiting = false,
  width = 'normal',
  children,
}: {
  title: string;
  back?: { title: string; url: string };
  /** Home on a phone: our name stands where the title comes in. */
  brand?: boolean;
  /** No heading below, so the bar's own name is always there, and is it. */
  pinned?: boolean;
  /** Its page is still on the way, so it is not a heading to start at yet. */
  waiting?: boolean;
  /** The page's own width, so the buttons end where the page does. */
  width?: PageWidth;
  /** The page's own buttons. */
  children?: ReactNode;
}) {
  const [scrolled, setPast] = useState(false);
  const past = scrolled || pinned;
  const Name = pinned && !waiting ? 'h1' : 'p';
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
      data-past={past || undefined}
      className={cn(
        'group/bar sticky top-(--strip) z-30 border-transparent border-b bg-background/95 pt-(--safe-top) backdrop-blur-lg transition-colors data-past:border-border',
        pinned && 'border-transparent!',
        // Its middle is the middle of the heading's first line, and it takes
        // up no room of its own.
        !pinned &&
          'split:data-past:bg-well/95 md:pointer-events-none md:mt-11 md:mb-[calc(-1px-1*--spacing(25))] md:bg-transparent md:backdrop-blur-none md:data-past:bg-background/95 md:data-past:backdrop-blur-lg dark:split:data-past:bg-background/95'
      )}
    >
      <div
        className={cn(
          '@container/bar relative mx-auto flex h-14 items-center gap-1 px-2 md:mx-0 md:px-10',
          WIDTHS[width]
        )}
      >
        {brand && (
          <span
            aria-hidden={past}
            className={cn(
              '-translate-y-1/2 absolute top-1/2 left-4 transition-opacity duration-200 md:hidden',
              past && 'opacity-0'
            )}
          >
            <Wordmark className="h-[1.375rem]" />
          </span>
        )}
        {back && (
          <BackLink
            to={back}
            className={cn(
              'md:-ml-2.5 transition-opacity duration-200 md:pointer-events-auto',
              // At rest a computer has it above the heading (page-frame.tsx).
              !past && 'md:invisible md:opacity-0'
            )}
          />
        )}
        <Name
          ref={name}
          tabIndex={pinned ? -1 : undefined}
          aria-hidden={!past}
          className={cn(
            'min-w-0 flex-1 truncate font-semibold text-base outline-none transition-[opacity,translate] duration-200',
            back ? 'pl-1 md:ml-1 md:border-l md:pl-3' : 'pl-2 md:pl-0',
            // With large text there is no room for it beside the buttons. When
            // it is the page's only heading, a screen reader still hears it.
            (back || children) &&
              (pinned ? '@max-[17rem]/bar:sr-only' : '@max-[17rem]/bar:hidden'),
            past ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
          )}
        >
          {title}
        </Name>
        <div className="ml-auto flex min-w-0 @min-[12rem]/bar:shrink-0 items-center gap-1 md:pointer-events-auto">
          {children}
          <FindButton className="md:hidden" />
        </div>
      </div>
    </header>
  );
}
