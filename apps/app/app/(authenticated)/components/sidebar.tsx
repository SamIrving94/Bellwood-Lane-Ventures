'use client';

import { UserButton } from '@repo/auth/client';
import { ModeToggle } from '@repo/design-system/components/mode-toggle';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@repo/design-system/components/ui/sidebar';
import {
  BarChart3Icon,
  BuildingIcon,
  CompassIcon,
  CrosshairIcon,
  FileTextIcon,
  GaugeIcon,
  GavelIcon,
  HammerIcon,
  HistoryIcon,
  HomeIcon,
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
  SlidersHorizontalIcon,
  TargetIcon,
  UsersIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { MobileTabBar, hasTabBar } from './mobile-tab-bar';

type GlobalSidebarProperties = {
  readonly children: ReactNode;
  readonly needsCount?: number;
};

/**
 * Sidebar — the founder decision loop, not a page-per-system directory.
 * Triage (Leads) → Decide (Appraisals/Batch) → Progress (Pipeline) →
 * Close (Book).
 *
 * Off-nav by design (reachable via direct URL / in-page links):
 *   - /actions (Home already shows them, under "When you have time")
 *   - /contacts, /intake → merged into Outreach (People / Inbox tabs)
 *   - /partners (agent-referral channel — shelved, not an active bet)
 *   - /auctions stays: it feeds the buying pipeline
 * Deleted outright (were dead or Paperclip-era): /agents, /campaigns,
 * /valuations.
 */
// Keyhole lives on the PUBLIC web project (invite-only, unlisted there — the
// founders reach it from here). NEXT_PUBLIC_WEB_URL follows the Kept domain
// cutover automatically; the fallback is the current live web deployment.
const keyholeUrl = `${process.env.NEXT_PUBLIC_WEB_URL || 'https://bellwood-web.vercel.app'}/keyhole`;

const data = {
  dealFlow: [
    // Ask Kept and Today in one screen (founder, 24 Dec 2026): the Ask box,
    // then the sellers who need a person now. The badge is that number.
    { title: 'Home', url: '/', icon: HomeIcon, hasBadge: true },
    // One pipeline (founder, 5 Dec 2026): every enquiry lands here as a
    // card. Quotes is no longer its own list; its answers open from the
    // card, and the log with the source report sits under Comms.
    { title: 'Pipeline', url: '/pipeline', icon: KanbanIcon },
    { title: 'Inbox', url: '/inbox', icon: MessagesSquareIcon },
    // Scouted prospects (was "Leads"). "Move to pipeline" sends one across.
    { title: 'Scout', url: '/leads', icon: TargetIcon },
    { title: 'Auctions', url: '/auctions', icon: HammerIcon },
    { title: 'Deep appraisals', url: '/appraisals', icon: GavelIcon },
    { title: 'Batch', url: '/batch', icon: SheetIcon },
    // Every deal's emails, read from Gmail, and the ones waiting for a deal.
    { title: 'Email log', url: '/deals/email-log', icon: MailOpenIcon },
    { title: 'Field network', url: '/network', icon: UsersIcon },
  ],
  money: [
    { title: 'Book', url: '/book', icon: LineChartIcon },
    { title: 'Investors', url: '/investors', icon: BuildingIcon },
  ],
  comms: [
    { title: 'Research', url: '/research', icon: SearchIcon },
    { title: 'Marketing', url: '/marketing', icon: MegaphoneIcon },
    // Every enquiry as it arrived, and where they came from.
    { title: 'Enquiry log', url: '/quotes', icon: FileTextIcon },
    // The one page a marketer can open (lib/dashboard-role.ts). Here so a
    // founder can see what they see.
    {
      title: 'Marketing report',
      url: '/reports/marketing',
      icon: BarChart3Icon,
    },
    { title: 'Outreach', url: '/outreach', icon: MailIcon },
    // The professional report tool — opens the public site in a new tab.
    { title: 'Keyhole', url: keyholeUrl, icon: KeyRoundIcon, external: true },
    { title: 'Documents', url: '/documents', icon: FileTextIcon },
  ],
  system: [
    {
      title: 'Valuation method',
      url: '/settings/valuation',
      icon: SlidersHorizontalIcon,
    },
    { title: 'AVM accuracy', url: '/appraisals/backtest', icon: CrosshairIcon },
    { title: 'Launch', url: '/launch', icon: RocketIcon },
    { title: 'Strategy', url: '/strategy', icon: MapIcon },
    { title: 'Guide', url: '/guide', icon: CompassIcon },
    { title: 'Changelog', url: '/changelog', icon: HistoryIcon },
    { title: 'Settings', url: '/settings', icon: Settings2Icon },
    { title: 'LLM usage', url: '/admin/llm-usage', icon: GaugeIcon },
  ],
};

type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  hasBadge?: boolean;
  /** Absolute URL on another site — rendered as a plain new-tab anchor. */
  external?: boolean;
};

// Stable slug per nav item for the in-app tour to anchor on. Selectors
// live in apps/app/app/(authenticated)/guide/tours.ts — keep these in sync.
const TOUR_SLUGS: Record<string, string> = {
  '/': 'home',
  '/quotes': 'quotes',
  '/leads': 'leads',
  '/appraisals': 'appraisals',
  '/batch': 'batch',
  '/pipeline': 'pipeline',
  '/launch': 'launch',
  '/strategy': 'strategy',
  '/book': 'book',
  '/investors': 'investors',
  '/research': 'research',
  '/marketing': 'marketing',
  '/outreach': 'outreach',
  '/contacts': 'contacts',
  '/documents': 'documents',
  '/guide': 'guide',
  '/settings': 'settings',
  '/admin/llm-usage': 'llm-usage',
};

function NavSection({
  label,
  items,
  pathname,
  needsCount,
}: {
  label: string;
  items: NavItem[];
  pathname: string;
  needsCount: number;
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem
            key={item.title}
            data-tour={
              TOUR_SLUGS[item.url]
                ? `sidebar-${TOUR_SLUGS[item.url]}`
                : undefined
            }
          >
            <SidebarMenuButton
              asChild
              tooltip={item.title}
              isActive={
                item.external
                  ? false
                  : item.url === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.url)
              }
            >
              {item.external ? (
                <a href={item.url} target="_blank" rel="noreferrer">
                  <item.icon />
                  <span>{item.title}</span>
                </a>
              ) : (
                <Link href={item.url}>
                  <item.icon />
                  <span>{item.title}</span>
                  {item.hasBadge && needsCount > 0 && (
                    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 font-medium text-white text-xs">
                      {needsCount > 99 ? '99+' : needsCount}
                    </span>
                  )}
                </Link>
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

export const GlobalSidebar = ({
  children,
  needsCount = 0,
}: GlobalSidebarProperties) => {
  const sidebar = useSidebar();
  const pathname = usePathname();
  const tabBar = hasTabBar(pathname);

  return (
    <>
      <Sidebar variant="inset">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <Link href="/" className="flex items-center gap-2 px-2 py-1.5">
                {/* kept. wordmark — lowercase, the full stop is the logo (wax).
                    Collapsed rail shows the k. monogram. */}
                <span className="font-semibold text-base tracking-tight">
                  {sidebar.open ? 'kept' : 'k'}
                  <span className="text-wax">.</span>
                </span>
              </Link>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <NavSection
            label="Deal flow"
            items={data.dealFlow}
            pathname={pathname}
            needsCount={needsCount}
          />
          <NavSection
            label="Money"
            items={data.money}
            pathname={pathname}
            needsCount={needsCount}
          />
          <NavSection
            label="Comms"
            items={data.comms}
            pathname={pathname}
            needsCount={needsCount}
          />
          <SidebarGroup className="mt-auto">
            <SidebarGroupContent>
              <SidebarMenu>
                {data.system.map((item) => (
                  <SidebarMenuItem
                    key={item.title}
                    data-tour={
                      TOUR_SLUGS[item.url]
                        ? `sidebar-${TOUR_SLUGS[item.url]}`
                        : undefined
                    }
                  >
                    <SidebarMenuButton
                      asChild
                      isActive={pathname.startsWith(item.url)}
                    >
                      <Link href={item.url}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem className="flex items-center gap-2">
              <UserButton
                showName
                appearance={{
                  elements: {
                    rootBox: 'flex overflow-hidden w-full',
                    userButtonBox: 'flex-row-reverse',
                    userButtonOuterIdentifier: 'truncate pl-0',
                  },
                }}
              />
              <div className="flex shrink-0 items-center gap-px">
                <ModeToggle />
              </div>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      {/* Room at the bottom on phones for the tab bar, where there is one. */}
      <SidebarInset
        className={
          tabBar ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0' : ''
        }
      >
        {children}
      </SidebarInset>
      {tabBar && <MobileTabBar needsCount={needsCount} />}
    </>
  );
};
