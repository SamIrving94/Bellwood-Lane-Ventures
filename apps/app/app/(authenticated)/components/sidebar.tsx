'use client';

import { UserButton } from '@repo/auth/client';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  useSidebar,
} from '@repo/design-system/components/ui/sidebar';
import { cn } from '@repo/design-system/lib/utils';
import {
  ChevronRightIcon,
  CompassIcon,
  Loader2Icon,
  SearchIcon,
} from 'lucide-react';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { runTourForPath } from '../guide/tour-launcher';
import { useFind } from './find/find';
import { MobileTabBar, hasTabBar } from './mobile-tab-bar';
import { useNeeds } from './seller/needs-context';
import {
  MAIN_NAV,
  NAV_GROUPS,
  type NavGroup,
  type NavItem,
  activeUrl,
} from './shell/nav';
import { ThemeButton } from './shell/theme-button';

/**
 * The menu (the list itself is shell/nav.ts). Four pages do the day's work and
 * never move. The rest are in folded groups: the group you are in is open, and
 * you can open others.
 */

const ROW =
  'group/row flex w-full items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent focus-visible:outline-sidebar-ring';

export const badgeText = (n: number): string => (n > 99 ? '99+' : String(n));

/** A slow page says so on the thing you tapped, not only once it arrives. */
function RowEnd({ children }: { children?: ReactNode }) {
  const { pending } = useLinkStatus();
  if (pending) {
    return (
      <span aria-hidden className="shrink-0 animate-late">
        <Loader2Icon className="size-4 animate-spin" />
      </span>
    );
  }
  return children;
}

function NavRow({
  item,
  active,
  count,
  inset = false,
}: {
  item: NavItem;
  active: boolean;
  count?: number;
  inset?: boolean;
}) {
  const { setOpenMobile } = useSidebar();
  const className = cn(
    ROW,
    inset ? 'min-h-10 pl-11 text-sm' : 'min-h-11 font-medium text-base',
    active
      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
      : 'text-sidebar-foreground/85'
  );
  const inside = (
    <>
      {!inset && (
        <item.icon
          aria-hidden
          className={cn(
            'size-5 shrink-0',
            active ? 'text-sidebar-primary' : 'opacity-80'
          )}
        />
      )}
      <span className="min-w-0 flex-1 truncate">{item.title}</span>
    </>
  );
  const tour = item.tour ? `sidebar-${item.tour}` : undefined;
  if (item.external) {
    return (
      <li data-tour={tour}>
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className={className}
        >
          {inside}
        </a>
      </li>
    );
  }
  return (
    <li data-tour={tour}>
      <Link
        href={item.url}
        aria-current={active ? 'page' : undefined}
        onClick={() => setOpenMobile(false)}
        className={className}
      >
        {inside}
        <RowEnd>
          {count ? (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-sidebar-foreground px-1.5 font-semibold text-sidebar text-sm tabular-nums">
              <span className="sr-only">, </span>
              {badgeText(count)}
              <span className="sr-only"> need you</span>
            </span>
          ) : null}
        </RowEnd>
      </Link>
    </li>
  );
}

function NavFold({
  group,
  current,
  open,
  onToggle,
}: {
  group: NavGroup;
  current: string | null;
  open: boolean;
  onToggle: () => void;
}) {
  const id = useId();
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className={cn(ROW, 'min-h-11 text-base text-sidebar-foreground/85')}
      >
        <group.icon aria-hidden className="size-5 shrink-0 opacity-80" />
        <span className="min-w-0 flex-1 truncate">{group.label}</span>
        <ChevronRightIcon
          aria-hidden
          className={cn(
            'size-4 shrink-0 opacity-60 transition-transform duration-200',
            open && 'rotate-90'
          )}
        />
      </button>
      <div
        id={id}
        inert={!open}
        className={cn(
          'grid transition-[grid-template-rows] duration-200',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        )}
      >
        <ul className="overflow-hidden">
          {group.items.map((item) => (
            <NavRow
              key={item.title}
              item={item}
              active={item.url === current}
              inset
            />
          ))}
        </ul>
      </div>
    </li>
  );
}

function FindBox() {
  const find = useFind();
  const { setOpenMobile } = useSidebar();
  const [keys, setKeys] = useState('');
  useEffect(() => {
    // Only a real keyboard has a shortcut worth showing.
    if (window.matchMedia('(pointer: fine)').matches) {
      setKeys(/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K');
    }
  }, []);
  return (
    <button
      type="button"
      data-tour="find"
      onClick={() => {
        setOpenMobile(false);
        find();
      }}
      className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-sidebar-border bg-sidebar-accent/50 px-3 text-sidebar-foreground/75 text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring"
    >
      <SearchIcon aria-hidden className="size-4.5 shrink-0" />
      <span className="flex-1 text-left">Find anything</span>
      <kbd className="whitespace-nowrap font-sans text-sidebar-foreground/60 text-xs">
        {keys}
      </kbd>
    </button>
  );
}

function Menu() {
  const { count: needsCount } = useNeeds();
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const current = activeUrl(pathname);
  const home = NAV_GROUPS.find((g) => g.items.some((i) => i.url === current));
  const [open, setOpen] = useState<string | null>(home?.label ?? null);

  // Arriving on a page by a link or the Find box opens its group.
  useEffect(() => {
    if (home) {
      setOpen(home.label);
    }
  }, [home]);

  return (
    <>
      <SidebarHeader className="gap-3 px-3 pt-[max(env(safe-area-inset-top),1rem)] pb-1">
        <Link
          href="/"
          onClick={() => setOpenMobile(false)}
          aria-label="Kept, home"
          className="w-fit rounded-md px-3 font-bold text-[1.625rem] text-sidebar-accent-foreground leading-none tracking-[-0.045em] focus-visible:outline-sidebar-ring"
        >
          kept<span className="text-wax">.</span>
        </Link>
        <FindBox />
      </SidebarHeader>
      <SidebarContent className="gap-0 px-3 py-2 [scrollbar-color:var(--sidebar-accent)_transparent] [scrollbar-width:thin]">
        <nav aria-label="Menu">
          <ul className="flex flex-col gap-0.5">
            {MAIN_NAV.map((item) => (
              <NavRow
                key={item.title}
                item={item}
                active={item.url === current}
                count={item.hasBadge ? needsCount : undefined}
              />
            ))}
          </ul>
          <ul className="mt-4 flex flex-col gap-0.5 border-sidebar-border border-t pt-4">
            {NAV_GROUPS.map((group) => (
              <NavFold
                key={group.label}
                group={group}
                current={current}
                open={open === group.label}
                onToggle={() =>
                  setOpen((now) => (now === group.label ? null : group.label))
                }
              />
            ))}
          </ul>
        </nav>
      </SidebarContent>
      <SidebarFooter className="gap-1 border-sidebar-border border-t px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <button
          type="button"
          onClick={() => {
            setOpenMobile(false);
            // After the phone's menu has slid away, or it covers the page.
            setTimeout(() => runTourForPath(pathname), 320);
          }}
          className={cn(ROW, 'min-h-10 text-sidebar-foreground/85 text-sm')}
        >
          <CompassIcon aria-hidden className="size-5 shrink-0 opacity-80" />
          Show me round
        </button>
        <div className="flex items-center gap-2 pl-3">
          <div className="min-w-0 flex-1">
            <UserButton
              showName
              appearance={{
                elements: {
                  rootBox: 'flex overflow-hidden w-full',
                  userButtonBox: 'flex-row-reverse',
                  // Clerk draws the name in its own dark ink, which cannot be
                  // read on the forest rail.
                  userButtonOuterIdentifier:
                    'truncate pl-0 text-sidebar-foreground!',
                },
              }}
            />
          </div>
          <ThemeButton />
        </div>
      </SidebarFooter>
    </>
  );
}

/**
 * The page sits one step inside <main>, never straight in it.
 *
 * When the last of a page has not arrived yet, React starts <main> again. It
 * then looks for <main> among <main>'s own children, does not find it, and
 * quietly draws the whole page a second time. That was 1 load in 5 on a busy
 * computer (26 Dec 2026, React 19.2 inside Next 15.5). With this step between
 * them it is this part that starts again, and nothing is drawn twice.
 */
const Inside = ({ children }: { readonly children: ReactNode }) => children;

export const GlobalSidebar = ({
  children,
}: {
  readonly children: ReactNode;
}) => {
  const pathname = usePathname();
  const tabBar = hasTabBar(pathname);

  return (
    <>
      <Sidebar variant="inset">
        <Menu />
      </Sidebar>
      {/* Room at the bottom on phones for the tab bar, where there is one. */}
      <SidebarInset
        id="main"
        className={cn(
          'min-h-dvh md:min-h-[calc(100dvh-1rem)]',
          tabBar && 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0'
        )}
      >
        <Inside>{children}</Inside>
      </SidebarInset>
      {tabBar && <MobileTabBar />}
    </>
  );
};
