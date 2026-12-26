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
 * Every page in the menu, once. The sidebar, the phone's Menu and the Find
 * box all read this list.
 *
 * Four pages do the day's work and are always in view. The rest sit in
 * folded groups (Dec 2026): 26 links in one column was the first thing that
 * made the app look like hard work.
 *
 * Off the menu by design (opened from another page, or by address):
 *   - /actions (Home shows them, under "When you have time")
 *   - /contacts (now a tab of Outreach)
 *   - /partners (agent referrals, parked)
 *   - every page of Settings (settings/pages.ts). The Find box knows them.
 */

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** What it is for, in plain words. Shown and searched in the Find box. */
  hint: string;
  /** The number of sellers who need a person goes on this one. */
  hasBadge?: boolean;
  /** On another site: opens in a new tab. */
  external?: boolean;
  /** Anchor for the guided tours (guide/tours.ts). */
  tour?: string;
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
    tour: 'home',
  },
  // One pipeline (founder, 5 Dec 2026): every enquiry lands here as a card.
  {
    title: 'Pipeline',
    url: '/pipeline',
    icon: KanbanIcon,
    hint: 'Every seller, by stage',
    tour: 'pipeline',
  },
  {
    title: 'Inbox',
    url: '/inbox',
    icon: MessagesSquareIcon,
    hint: 'Every text and email with a seller',
  },
  // Scouted homes. "Move to pipeline" sends one across.
  {
    title: 'Scout',
    url: '/leads',
    icon: TargetIcon,
    hint: 'Homes we found that may need a fast sale',
    tour: 'leads',
  },
];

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
        tour: 'appraisals',
      },
      {
        title: 'Value a list',
        url: '/batch',
        icon: SheetIcon,
        hint: 'Upload a spreadsheet of homes, biggest discount first',
        tour: 'batch',
      },
      {
        title: 'Research',
        url: '/research',
        icon: SearchIcon,
        hint: 'Ask about any area: prices, agents, flood risk',
        tour: 'research',
      },
      {
        title: 'Paste a message',
        url: '/intake',
        icon: ClipboardPasteIcon,
        hint: 'A home somebody mentioned on WhatsApp, put on Scout',
      },
      {
        title: 'Builders',
        url: '/network',
        icon: UsersIcon,
        hint: 'Who views homes for us, and does the work',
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
        tour: 'book',
      },
      {
        title: 'Investors',
        url: '/investors',
        icon: BuildingIcon,
        hint: 'Deals passed on to investors, and fees',
        tour: 'investors',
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
        tour: 'marketing',
      },
      // The one page a marketer can open (lib/dashboard-role.ts).
      {
        title: 'Marketing report',
        url: '/reports/marketing',
        icon: BarChart3Icon,
        hint: 'Which adverts bring sellers',
      },
      // Every enquiry as it arrived, and where they came from.
      {
        title: 'Enquiry log',
        url: '/quotes',
        icon: FileTextIcon,
        hint: 'Every enquiry, as it arrived',
        tour: 'quotes',
      },
      {
        title: 'Outreach',
        url: '/outreach',
        icon: MailIcon,
        hint: 'Letters and emails to possible sellers',
        tour: 'outreach',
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
      // Every deal's emails, read from Gmail, and the ones waiting for a deal.
      {
        title: 'Email log',
        url: '/deals/email-log',
        icon: MailOpenIcon,
        hint: 'Emails from Gmail, filed by deal',
      },
      {
        title: 'Documents',
        url: '/documents',
        icon: FileTextIcon,
        hint: 'Read a probate grant, lease or contract',
        tour: 'documents',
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
        hint: 'Alerts, messages, booking, Google and more',
        tour: 'settings',
      },
      {
        title: 'Guide',
        url: '/guide',
        icon: CompassIcon,
        hint: 'Be shown round, one page at a time',
        tour: 'guide',
      },
      {
        title: 'Changelog',
        url: '/changelog',
        icon: HistoryIcon,
        hint: 'What is new, with a guide to each',
      },
      {
        title: 'Valuation accuracy',
        url: '/appraisals/backtest',
        icon: CrosshairIcon,
        hint: 'How close our valuations were to real sales',
      },
      {
        title: 'Launch',
        url: '/launch',
        icon: RocketIcon,
        hint: 'The launch to-do board',
        tour: 'launch',
      },
      {
        title: 'Strategy',
        url: '/strategy',
        icon: MapIcon,
        hint: 'The plan, and ideas to decide on',
        tour: 'strategy',
      },
    ],
  },
];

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
  // A seller's own card is part of the pipeline, though its address is /deals,
  // and catching up is the end of the list on Home.
  if (pathname.startsWith('/deals/')) {
    return '/pipeline';
  }
  return pathname === '/catch-up' ? '/' : null;
}
