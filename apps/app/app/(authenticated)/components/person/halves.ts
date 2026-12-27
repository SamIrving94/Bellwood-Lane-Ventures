import { cn } from '@repo/design-system/lib/utils';
import { MARGINS, WIDTHS } from '../page-widths';

/**
 * How a seller's two halves share a page, for the page and for its loading
 * picture. What we know scrolls with the page. What was said stands beside
 * it, as tall as the screen, on the right as it is in the Inbox: so opening
 * the details from there only changes the left. (No 'use client': the page
 * is built on the server.)
 */

/** The bar over both, which has to know its own height. */
export const BAR_OVER_BOTH = 'both:h-[calc(4.25rem+var(--safe-top))]';

export const SAID =
  'both:flex sticky top-[calc(var(--strip)+var(--safe-top)+4.25rem)] hidden h-[calc(100dvh-var(--strip)-var(--safe-top)-4.25rem)] w-[42%] max-w-[34rem] shrink-0 flex-col border-l';

/** Its own container: the room it has is what is left. */
export const KNOWN = '@container/known min-w-0 flex-1';

/** One column, in the order of a phone, until who they are fits at the side. */
export const KNOWN_GRID = cn(
  MARGINS,
  WIDTHS.normal,
  'grid @min-[54rem]/known:grid-cols-[minmax(0,1fr)_22rem] @min-[54rem]/known:gap-6 gap-4 pt-4 pb-10 md:pt-6 md:pb-14'
);
export const KNOWN_MAIN =
  'contents @min-[54rem]/known:flex @min-[54rem]/known:flex-col @min-[54rem]/known:gap-6';
export const KNOWN_LAST = 'order-last @min-[54rem]/known:order-none';
