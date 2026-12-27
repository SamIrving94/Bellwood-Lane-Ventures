import {
  BarChart3Icon,
  BuildingIcon,
  ClipboardPasteIcon,
  CompassIcon,
  CrosshairIcon,
  FileTextIcon,
  GavelIcon,
  HammerIcon,
  HistoryIcon,
  HomeIcon,
  InboxIcon,
  KanbanIcon,
  KeyRoundIcon,
  LineChartIcon,
  type LucideIcon,
  MailIcon,
  MailOpenIcon,
  MapIcon,
  MegaphoneIcon,
  MessagesSquareIcon,
  RocketIcon,
  SearchIcon,
  Settings2Icon,
  SheetIcon,
  TargetIcon,
  UsersIcon,
} from 'lucide-react';

/**
 * Every page in the menu, once. The rail, the phone's Menu and the Find box
 * all read this list.
 *
 * Four pages do the day's work and are always in view. The rest sit in
 * folded groups (Dec 2026): 26 links in one column was the first thing that
 * made the app look like hard work.
 *
 * Off the menu by design (opened from another page, or by address):
 *   - /actions (Home shows them, under "When you have time")
 *   - /contacts (now a tab of Outreach)
 *   - /partners (agent referrals, parked)
 *   - every page of Settings (settings/pages.ts)
 * The Find box knows all but /partners (find/pages.ts).
 */

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** What it is for, in plain words. Shown and searched in the Find box. */
  hint: string;
  /**
   * What it was called before (most got plainer names on 26 Dec 2026). Whoever
   * types the old name in the Find box is told the new one.
   */
  was?: string;
  /** What else people may type for it in the Find box. Never shown. */
  also?: string;
  /** The number of sellers who need a person goes on this one. */
  hasBadge?: boolean;
  /** On another site: opens in a new tab. */
  external?: boolean;
};

export type NavGroup = { label: string; icon: LucideIcon; items: NavItem[] };

// Keyhole lives on the PUBLIC web project (invite-only, unlisted there; the
// founders reach it from here). NEXT_PUBLIC_WEB_URL follows the Kept domain
// cutover automatically; the fallback is the current live web deployment.
const keyholeUrl = `${process.env.NEXT_PUBLIC_WEB_URL || 'https://bellwood-web.vercel.app'}/keyhole`;

export const MAIN_NAV: NavItem[] = [
  // Ask Kept and Today in one screen (founder, 24 Dec 2026).
  {
    title: 'Home',
    url: '/',
    icon: HomeIcon,
    hint: 'Who needs you today, and Ask Kept',
    hasBadge: true,
  },
  // One pipeline (founder, 5 Dec 2026): every enquiry lands here as a card.
  {
    title: 'Pipeline',
    url: '/pipeline',
    icon: KanbanIcon,
    hint: 'Every seller, by stage',
    also: 'deals board cards leads',
  },
  {
    title: 'Inbox',
    url: '/inbox',
    icon: MessagesSquareIcon,
    hint: 'Every text and email with a seller',
    also: 'messages chats replies',
  },
  // Scouted homes. "Move to pipeline" sends one across.
  {
    title: 'Scout',
    url: '/leads',
    icon: TargetIcon,
    hint: 'Homes we found that may need a fast sale',
    also: 'leads listings probate shortlist',
  },
];

/** What the tour of the menu calls each of those (guide/tours.ts). */
export const menuTour = (item: NavItem): string =>
  `menu-${item.title.toLowerCase()}`;

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Finding homes',
    icon: SearchIcon,
    items: [
      {
        title: 'Auctions',
        url: '/auctions',
        icon: HammerIcon,
        hint: 'Unsold lots, and sales coming up',
      },
      {
        title: 'Appraisals',
        url: '/appraisals',
        icon: GavelIcon,
        hint: 'A long look at each strong home, and what to pay',
        was: 'Deep appraisals',
        also: 'valuations',
      },
      {
        title: 'Value a list',
        url: '/batch',
        icon: SheetIcon,
        hint: 'Upload a spreadsheet of homes, biggest discount first',
        was: 'Batch',
        also: 'appraisals csv excel',
      },
      {
        title: 'Research',
        url: '/research',
        icon: SearchIcon,
        hint: 'Ask about any area: prices, agents, flood risk',
        also: 'concierge chat questions',
      },
      {
        title: 'Paste a message',
        url: '/intake',
        icon: ClipboardPasteIcon,
        hint: 'A home somebody mentioned on WhatsApp, put on Scout',
        was: 'WhatsApp Intake',
      },
      {
        title: 'Builders',
        url: '/network',
        icon: UsersIcon,
        hint: 'Who views homes for us, and does the work',
        was: 'Field network',
        also: 'suppliers trades contractors',
      },
    ],
  },
  {
    label: 'Money',
    icon: LineChartIcon,
    items: [
      {
        title: 'Homes we bought',
        url: '/book',
        icon: LineChartIcon,
        hint: 'What we put in, and what we made',
        was: 'Book',
        also: 'portfolio profit',
      },
      {
        title: 'Investors',
        url: '/investors',
        icon: BuildingIcon,
        hint: 'Homes passed on to investors, and fees',
        was: 'Investor feed',
        also: 'buyers packs',
      },
    ],
  },
  {
    label: 'Marketing',
    icon: MegaphoneIcon,
    items: [
      {
        title: 'Marketing',
        url: '/marketing',
        icon: MegaphoneIcon,
        hint: 'Posts and guides waiting to go out',
        also: 'queue blog',
      },
      // The one page a marketer can open (lib/dashboard-role.ts).
      {
        title: 'Marketing report',
        url: '/reports/marketing',
        icon: BarChart3Icon,
        hint: 'Which adverts bring sellers',
        also: 'performance ads google facebook meta',
      },
      // Every enquiry as it arrived, and where they came from.
      {
        title: 'Enquiry log',
        url: '/quotes',
        icon: FileTextIcon,
        hint: 'Every enquiry, as it arrived',
        also: 'quotes forms enquiries',
      },
      {
        title: 'Outreach',
        url: '/outreach',
        icon: MailIcon,
        hint: 'Emails to agents, solicitors and sellers, for you to send',
        also: 'holds vendor letters',
      },
      // The professional report tool, on the public site.
      {
        title: 'Keyhole',
        url: keyholeUrl,
        icon: KeyRoundIcon,
        hint: 'Property reports for professionals. Opens our website',
        external: true,
      },
    ],
  },
  {
    label: 'Paperwork',
    icon: InboxIcon,
    items: [
      // Every seller's emails, read from Gmail, and the ones with nobody yet.
      {
        title: 'Email log',
        url: '/deals/email-log',
        icon: MailOpenIcon,
        hint: 'Emails from Gmail, each with its seller',
      },
      {
        title: 'Documents',
        url: '/documents',
        icon: FileTextIcon,
        hint: 'Read a probate grant, lease or contract',
      },
    ],
  },
  {
    label: 'Settings and help',
    icon: Settings2Icon,
    items: [
      {
        title: 'Settings',
        url: '/settings',
        icon: Settings2Icon,
        hint: 'Your account, light or dark, alerts, messages and more',
        also: 'mode theme booking google',
      },
      {
        title: 'Guide',
        url: '/guide',
        icon: CompassIcon,
        hint: 'Be shown round, one page at a time',
        also: 'help tour tutorial',
      },
      {
        title: 'Changelog',
        url: '/changelog',
        icon: HistoryIcon,
        hint: 'What is new, with a guide to each',
        also: 'whats updates changes',
      },
      {
        title: 'Valuation accuracy',
        url: '/appraisals/backtest',
        icon: CrosshairIcon,
        hint: 'How close our valuations were to real sales',
        was: 'AVM accuracy',
        also: 'backtest',
      },
      {
        title: 'Launch',
        url: '/launch',
        icon: RocketIcon,
        hint: 'The launch to-do board',
      },
      {
        title: 'Strategy',
        url: '/strategy',
        icon: MapIcon,
        hint: 'The plan, and ideas to decide on',
      },
    ],
  },
];

/** Whether the rail was left wide (frame.tsx). Read on the server too. */
export const RAIL_COOKIE = 'sidebar_state';

export const badgeText = (n: number): string => (n > 99 ? '99+' : String(n));

/** Opened from Settings, though the address says Scout or a seller. */
const SETTINGS_ELSEWHERE = new Set([
  '/leads/scorer-config',
  '/deals/offer-config',
]);

/**
 * The page a path belongs to: the longest match wins, so /appraisals/backtest
 * lights up "Valuation accuracy" and not "Appraisals" as well.
 */
export function activeUrl(pathname: string): string | null {
  const all = [...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)];
  if (SETTINGS_ELSEWHERE.has(pathname)) {
    return '/settings';
  }
  let best: string | null = null;
  for (const { url, external } of all) {
    const hit =
      !external &&
      (url === '/'
        ? pathname === '/'
        : pathname === url || pathname.startsWith(`${url}/`));
    if (hit && url.length > (best?.length ?? 0)) {
      best = url;
    }
  }
  if (best) {
    return best;
  }
  // A seller's own card is part of the pipeline, though its address is /deals.
  if (pathname.startsWith('/deals/')) {
    return '/pipeline';
  }
  // Both are more of the list on Home.
  return pathname === '/catch-up' || pathname === '/coming-up' ? '/' : null;
}
