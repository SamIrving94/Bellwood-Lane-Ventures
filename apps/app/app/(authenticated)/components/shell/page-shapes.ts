import { detailsPath } from '@/lib/seller-people';
import { SETTINGS } from '../../settings/pages';
import type { PageWidth } from '../page-widths';
import { recall } from '../person/remember';
import { MAIN_NAV, NAV_GROUPS, activeUrl } from './nav';

/**
 * What each page looks like, known before it arrives: its name, how wide it
 * is, the way back, and the shape of what is on it. The picture that stands in
 * for it (loading-parts.tsx) reads this, so nothing jumps when the page lands.
 * `page-shapes.test.ts` holds it against the pages themselves.
 */

export type Shape =
  | 'list'
  | 'tabs'
  | 'numbers'
  | 'form'
  | 'cards'
  | 'board'
  | 'one';

export type Looks = {
  /** Null when only the page itself knows it: a home, a document. */
  title: string | null;
  width: PageWidth;
  shape: Shape;
  back?: { title: string; url: string };
};

const HOME = { title: 'Home', url: '/' };
const TO_SETTINGS = { title: 'Settings', url: '/settings' };

/** Left out: the name it has in the menu, `normal`, and a list. */
export const PAGES: Record<string, Partial<Looks>> = {
  '/pipeline': { width: 'full', shape: 'board' },
  '/inbox': { width: 'text' },
  '/leads': { shape: 'cards' },
  '/auctions': { shape: 'tabs' },
  '/appraisals': { shape: 'tabs' },
  '/batch': { shape: 'form' },
  '/research': { width: 'text', shape: 'form' },
  '/intake': { width: 'text', shape: 'form' },
  '/network': {},
  '/book': { shape: 'numbers' },
  '/investors': { shape: 'numbers' },
  '/marketing': { width: 'text', shape: 'tabs' },
  '/marketing/guides': { title: 'Marketing', width: 'text', shape: 'tabs' },
  '/marketing/done': { title: 'Marketing', width: 'text', shape: 'tabs' },
  '/quotes': {},
  '/outreach': { width: 'text', shape: 'tabs' },
  '/deals/email-log': { width: 'text' },
  '/documents': { shape: 'form' },
  '/settings': { width: 'text' },
  '/guide': { width: 'text' },
  '/changelog': { width: 'text' },
  '/appraisals/backtest': { shape: 'numbers' },
  '/launch': { width: 'text', shape: 'tabs' },
  '/strategy': { width: 'text' },
  '/partners': { title: 'Partners', width: 'text' },
  '/catch-up': { title: 'Catch up', width: 'text', shape: 'one', back: HOME },
  '/coming-up': { title: 'Coming up', width: 'text', back: HOME },
  '/actions': { title: 'To do', width: 'text', back: HOME },
  '/leads/calibration': {
    title: 'How good are the scores?',
    width: 'text',
    shape: 'numbers',
    back: { title: 'Scout', url: '/leads' },
  },
  '/settings/phone': { title: 'Kept on your phone' },
  '/settings/ai': { shape: 'numbers' },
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
      width: 'text',
      shape: 'form',
      back: TO_SETTINGS,
      ...own,
    };
  }
  const inMenu = MENU.find((item) => item.url === path);
  if (own || inMenu) {
    return {
      title: inMenu?.title ?? null,
      width: 'normal',
      shape: 'list',
      ...own,
    };
  }
  // The pack belongs to a seller.
  const [, dealId] = PACK.exec(path) ?? [];
  if (dealId) {
    return {
      title: 'Investor pack',
      width: 'text',
      shape: 'form',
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
    width: parent && NARROW_INSIDE.has(parent.url) ? 'text' : 'normal',
    shape: 'form',
    back: parent && { title: parent.title, url: parent.url },
  };
}
