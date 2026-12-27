/**
 * THE PAGES "ASK KEPT" CAN OPEN
 * -----------------------------
 * The assistant may only send a founder to a page on this list, or to one
 * card (`/deals/<id>`) it was shown. Anything else it names is dropped, so
 * a made-up path can never become a broken link. Plain words in `what`:
 * the model reads them to pick the page.
 */

export type AppPage = { path: string; name: string; what: string };

export const APP_PAGES: AppPage[] = [
  {
    path: '/',
    name: 'Home',
    what: 'The sellers who need a person now, then things to review when there is time',
  },
  {
    path: '/catch-up',
    name: 'Catch up',
    what: 'Sellers who went quiet, one at a time: book a date, or close them',
  },
  {
    path: '/coming-up',
    name: 'Coming up',
    what: 'The diary: every booked call and follow-up, day by day',
  },
  {
    path: '/pipeline',
    name: 'Pipeline',
    what: 'Every seller card by stage: New, Talking, Viewing, Offer sent, Agreed, Exchanged',
  },
  {
    path: '/inbox',
    name: 'Inbox',
    what: 'Every conversation: texts, emails and calls, one thread per seller',
  },
  {
    path: '/leads',
    name: 'Scout',
    what: 'Scouted prospects (probate notices, reduced listings) not yet in the pipeline',
  },
  {
    path: '/auctions',
    name: 'Auctions',
    what: 'Upcoming lots and unsold auction lots worth a call',
  },
  {
    path: '/appraisals',
    name: 'Appraisals',
    what: 'A long look at each strong home',
  },
  {
    path: '/deals/email-log',
    name: 'Email log',
    what: 'Deal emails from Gmail, and unfiled ones',
  },
  {
    path: '/quotes',
    name: 'Enquiry log',
    what: 'Every enquiry as it arrived, and where it came from',
  },
  {
    path: '/reports/marketing',
    name: 'Marketing report',
    what: 'Enquiries by advert, for the ads',
  },
  {
    path: '/book',
    name: 'Homes we bought',
    what: 'Deals bought and their numbers',
  },
  { path: '/investors', name: 'Investors', what: 'Investor list and packs' },
  { path: '/marketing', name: 'Marketing', what: 'Guides, campaigns, content' },
  { path: '/research', name: 'Research', what: 'Area and property research' },
  { path: '/settings', name: 'Settings', what: 'All settings' },
  {
    path: '/settings/phone',
    name: 'Phone app',
    what: 'Install the app and turn on push alerts',
  },
  {
    path: '/settings/messages',
    name: 'Messages',
    what: 'The words sellers get (WhatsApp, texts)',
  },
  {
    path: '/settings/booking',
    name: 'Booking',
    what: 'Booking link for seller calls',
  },
  {
    path: '/settings/google',
    name: 'Google',
    what: 'Gmail, Calendar, Drive connection',
  },
  {
    path: '/changelog',
    name: "What's new",
    what: 'Recent changes to the app, with guides',
  },
];

const DEAL_PATH = /^\/deals\/([a-z0-9]{8,40})$/i;

/**
 * The path if the assistant may open it, else null. `dealIds` are the cards
 * it was shown in this turn.
 */
export function allowedPath(
  path: string | null | undefined,
  dealIds: ReadonlySet<string>
): string | null {
  if (!path) {
    return null;
  }
  const clean = path.trim().split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (APP_PAGES.some((p) => p.path === clean)) {
    return clean;
  }
  const deal = DEAL_PATH.exec(clean);
  if (deal && dealIds.has(deal[1])) {
    return clean;
  }
  return null;
}

export function pageName(path: string): string {
  return APP_PAGES.find((p) => p.path === path)?.name ?? 'Seller card';
}
