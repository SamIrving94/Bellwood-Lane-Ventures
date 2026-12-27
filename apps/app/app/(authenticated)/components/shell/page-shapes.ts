import { detailsPath } from '@/lib/seller-people';
import { SETTINGS } from '../../settings/pages';
import type { PageWidth } from '../page-widths';
import { recall } from '../person/remember';
import type { Lines } from './bones';
import { MAIN_NAV, NAV_GROUPS, activeUrl } from './nav';

/**
 * What each page looks like, known before it arrives: its name, the words
 * under it, how wide it is, the way back, and what is on it. The picture that
 * stands in for it (loading-parts.tsx) reads this, so the words are there the
 * moment you tap and nothing jumps when the page lands. `page-shapes.test.ts`
 * holds it against the pages themselves.
 */

/** What is on a page, from the top. */
export type Part =
  | 'tabs'
  | 'search'
  | 'search and pick'
  | 'numbers'
  | 'section'
  | 'section with a line'
  | 'row'
  | 'list'
  | 'form'
  | 'file'
  | 'homes'
  | 'lots'
  | 'board';

export type Looks = {
  /** Null when only the page itself knows it: a home, a document. */
  title: string | null;
  /**
   * The words under the name. When they change with what is on the page, how
   * many lines to keep for them instead.
   */
  intro: string | Lines;
  width: PageWidth;
  parts: readonly Part[];
  back?: { title: string; url: string };
};

const HOME = { title: 'Home', url: '/' };
const TO_SETTINGS = { title: 'Settings', url: '/settings' };

/** Left out: the name it has in the menu, one line, `normal`, and a list. */
export const PAGES: Record<string, Partial<Looks>> = {
  '/pipeline': { width: 'full', parts: ['tabs', 'board'] },
  '/inbox': { width: 'text' },
  '/leads': { intro: [2, 1], parts: ['homes'] },
  '/auctions': {
    intro:
      'Homes that went to auction and did not sell. The auction house is open to offers, so ring them, not the owner.',
    parts: ['lots'],
  },
  '/appraisals': {
    intro:
      'A long look at the strongest homes and the auction lots coming up. New ones are written every morning at 8:30.',
    parts: ['tabs', 'list'],
  },
  '/batch': {
    intro:
      'Upload a spreadsheet of homes. The app values each one and puts the biggest discounts first.',
    parts: ['file'],
  },
  '/research': {
    intro:
      'Ask about any area in the UK: prices, agents, flood risk, planning.',
    width: 'text',
    parts: ['form'],
  },
  '/intake': {
    intro:
      'Seen a home for sale in a WhatsApp group? Paste the message here, and we will read it and put the home on Scout.',
    width: 'text',
    parts: ['form'],
  },
  '/network': { intro: [2, 2] },
  '/book': {
    intro: 'What we put into each one, and what we made when it sold.',
    parts: ['numbers', 'section'],
  },
  '/investors': {
    intro:
      'Homes we have offered to investors, and who can see them. They never see who is selling.',
    parts: ['section with a line', 'section'],
  },
  '/marketing': {
    intro:
      'Words the app has written for you. It never posts anything by itself.',
    width: 'text',
    parts: ['tabs', 'list'],
  },
  '/marketing/guides': {
    title: 'Marketing',
    intro:
      'Words the app has written for you. It never posts anything by itself.',
    width: 'text',
    parts: ['tabs', 'list'],
  },
  '/marketing/done': {
    title: 'Marketing',
    intro:
      'Words the app has written for you. It never posts anything by itself.',
    width: 'text',
    parts: ['tabs', 'list'],
  },
  '/quotes': { intro: [3, 2], parts: ['search', 'list'] },
  '/outreach': {
    intro:
      'Emails the app has written to estate agents, solicitors and sellers. You send every one yourself.',
    width: 'text',
    parts: ['tabs', 'section'],
  },
  '/deals/email-log': {
    intro:
      'Kept reads your Gmail every half an hour. It keeps emails with a seller or a solicitor, and leaves the rest alone.',
    width: 'text',
    parts: ['section'],
  },
  '/documents': {
    intro:
      'Upload a grant of probate, and the app reads out who can sell, the address and the solicitor.',
    parts: ['file'],
  },
  '/settings': { width: 'text', parts: ['section', 'section', 'section'] },
  '/guide': {
    intro:
      'Short tours of the real app. Each one opens the page and points at what is on it. Nothing gets changed.',
    width: 'text',
    parts: ['row', 'section', 'section'],
  },
  '/changelog': {
    intro: [2, 1],
    width: 'text',
    parts: ['search and pick', 'section'],
  },
  '/appraisals/backtest': { intro: [3, 2], parts: ['numbers', 'section'] },
  '/launch': {
    intro:
      'The jobs from the October launch, one at a time. Press Done, and the next one comes up.',
    width: 'text',
    parts: ['tabs', 'form'],
  },
  '/strategy': {
    intro: 'The plan you share, and ideas that need a yes or a no.',
    width: 'text',
    parts: ['section', 'section'],
  },
  '/partners': {
    title: 'Partners',
    intro:
      'Estate agents who have told us about a home on the website. Each one has a link of their own to send people.',
    width: 'text',
  },
  '/catch-up': { title: 'Catch up', width: 'text', parts: [], back: HOME },
  '/coming-up': {
    title: 'Coming up',
    intro: 'Each seller joins your list on Home on their day.',
    width: 'text',
    parts: ['section', 'section'],
    back: HOME,
  },
  '/actions': {
    title: 'To do',
    intro:
      'Things the app has put aside for you. Sellers waiting to hear from you are on Home.',
    width: 'text',
    parts: ['section', 'section'],
    back: HOME,
  },
  '/leads/calibration': {
    title: 'How good are the scores?',
    intro: [3, 2],
    width: 'text',
    parts: ['form', 'section'],
    back: { title: 'Scout', url: '/leads' },
  },
  '/settings/account': {
    intro: 'What you sign in to Kept with. Only you can see this page.',
    parts: ['tabs', 'list'],
  },
  '/settings/phone': {
    title: 'Kept on your phone',
    intro:
      'Two steps, and no app store. Then your phone buzzes when a seller gets in touch.',
  },
  '/settings/messages': {
    intro: 'What we say to a seller first. Short, friendly, and never a price.',
    parts: ['section', 'section'],
  },
  '/settings/text-number': { intro: [2, 1], parts: ['form', 'section'] },
  '/settings/booking': {
    intro:
      'Sellers pick a time in Ant’s Google Calendar. The call then becomes the next step on their card.',
  },
  '/settings/google': {
    intro:
      'Your drafts, calendar and email log use the Kept Google account. Nothing is ever sent to a seller from here.',
  },
  '/settings/marketing-access': {
    intro:
      'For the person running your adverts. They get one page, the marketing report, and they cannot change anything.',
    parts: ['section', 'form'],
  },
  '/settings/scouting': {
    intro:
      'The towns and postcodes where you buy. The scout looks there for homes with a seller who may need to move quickly.',
  },
  '/leads/scorer-config': {
    intro:
      'What counts for how much when the scout scores a home. A change counts from the next time it goes out. Homes it has scored already stay as they are.',
    parts: ['list'],
  },
  '/deals/offer-config': {
    intro:
      'How far under its value we buy a home, and the lines we never cross. A change counts from the next offer. Offers already made stay as they are.',
    parts: ['list'],
  },
  '/settings/valuation': {
    intro:
      'How we get to a figure, and the numbers you can change. A change counts from the next valuation.',
    parts: ['section', 'form'],
  },
  '/settings/ai': {
    intro: 'What AI does for Kept, which one does it, and about what it costs.',
    parts: ['section', 'section'],
  },
};

const MENU = [...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)];
const SETTINGS_PAGES = SETTINGS.flatMap((g) => g.pages);

/** One of our documents reads best narrow, like the page it was. */
const NARROW_INSIDE = new Set(['/documents', '/changelog']);

const PACK = /^\/deals\/([^/]+)\/pack$/;

export function looksOf(path: string): Looks {
  const own = PAGES[path];
  const setting = SETTINGS_PAGES.find((p) => p.url === path);
  if (setting) {
    return {
      title: setting.title,
      intro: [2, 2],
      width: 'text',
      parts: ['form'],
      back: TO_SETTINGS,
      ...own,
    };
  }
  const inMenu = MENU.find((item) => item.url === path);
  if (own || inMenu) {
    return {
      title: inMenu?.title ?? null,
      intro: [1, 1],
      width: 'normal',
      parts: ['list'],
      ...own,
    };
  }
  // The pack belongs to a seller.
  const [, dealId] = PACK.exec(path) ?? [];
  if (dealId) {
    return {
      title: 'Investor pack',
      intro: [3, 2],
      width: 'text',
      parts: ['form'],
      back: {
        title: recall(dealId)?.name ?? 'Details',
        url: detailsPath(dealId),
      },
    };
  }
  // Something inside one of those: one enquiry, one appraisal.
  const parent = MENU.find((item) => item.url === activeUrl(path));
  return {
    title: null,
    intro: [1, 1],
    width: parent && NARROW_INSIDE.has(parent.url) ? 'text' : 'normal',
    parts: ['form'],
    back: parent && { title: parent.title, url: parent.url },
  };
}
