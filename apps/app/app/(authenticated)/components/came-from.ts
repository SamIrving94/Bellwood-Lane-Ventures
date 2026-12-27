import { sellerAt } from '@/lib/seller-people';
import { firstName } from '@repo/database/person-name';
import { recall } from './person/remember';
import { looksOf } from './shell/page-shapes';

export type WayBack = { title: string; url: string };

/** What a page is called on the way back to it. Null when nobody can say. */
function nameOf(path: string): string | null {
  const seller = sellerAt(path);
  if (!seller) {
    return looksOf(path).title;
  }
  const known = recall(seller.dealId);
  return known && (firstName(known.name) ?? known.name);
}

/**
 * Where "‹" goes, and what it says. One enquiry can be opened from the
 * Enquiry log, from a seller or from To do, and it goes back to that one.
 * Opened from nowhere, or from a page with no name, it goes up to the page it
 * belongs to.
 *
 * `before` is the path that the browser's own Back would open.
 */
export function wayBack(
  up: WayBack,
  { here, before }: { here: string; before: string | null }
): WayBack {
  const upPath = new URL(up.url, 'https://kept').pathname;
  if (before === null || before === here || before === upPath) {
    return up;
  }
  const title = nameOf(before);
  return title ? { title, url: before } : up;
}
