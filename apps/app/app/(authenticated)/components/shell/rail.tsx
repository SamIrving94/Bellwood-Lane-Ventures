'use client';

import type { Who } from '@/lib/who';
import { cn } from '@repo/design-system/lib/utils';
import {
  ChevronRightIcon,
  CompassIcon,
  Loader2Icon,
  PanelLeftIcon,
  SearchIcon,
} from 'lucide-react';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { glideTo } from '../calm';
import { useFadeEnds } from '../fade-ends';
import { useFind } from '../find/find';
import { useNeeds } from '../seller/needs-context';
import { useTour } from '../tour/tour-provider';
import { Wordmark } from '../wordmark';
import { ACCOUNT_PAGE, AccountMenu, Face } from './account-menu';
import { useFrame } from './frame';
import {
  MAIN_NAV,
  NAV_GROUPS,
  type NavGroup,
  type NavItem,
  activeUrl,
  badgeText,
  menuTour,
} from './nav';
import { ThemeButton } from './theme-button';

/**
 * The menu on a computer (the list itself is nav.ts). Four pages do the day's
 * work and never move. The rest are in folded groups: the group you are in is
 * open, and you can open others.
 *
 * It can be made small, down to its pictures. Every picture stays exactly
 * where it was: only the words slide out of sight.
 */

const ROW =
  'group/row flex w-full items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent focus-visible:outline-sidebar-ring';

/** The words of a row, which are what goes when the rail is made small. */
function Words({ children }: { children: ReactNode }) {
  const { wide } = useFrame();
  return (
    <span
      className={cn(
        'min-w-0 flex-1 overflow-hidden whitespace-nowrap transition-opacity duration-150',
        !wide && 'opacity-0'
      )}
    >
      {children}
    </span>
  );
}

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

function Badge({ count, small }: { count: number; small: boolean }) {
  return (
    <span
      className={cn(
        'flex items-center justify-center rounded-full bg-sidebar-foreground font-semibold text-sidebar tabular-nums',
        small
          ? '-top-3 -right-4 absolute h-5 min-w-5 px-1 text-xs ring-2 ring-sidebar'
          : 'min-h-6 min-w-6 px-1.5 text-sm leading-none'
      )}
    >
      <span className="sr-only">, </span>
      {badgeText(count)}
      <span className="sr-only"> need you</span>
    </span>
  );
}

function NavRow({
  item,
  active,
  count = 0,
  inset = false,
}: {
  item: NavItem;
  active: boolean;
  count?: number;
  inset?: boolean;
}) {
  const { wide } = useFrame();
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
        <span className="relative shrink-0">
          <item.icon
            aria-hidden
            className={cn(
              'size-5',
              active ? 'text-sidebar-primary' : 'opacity-80'
            )}
          />
          {!wide && count > 0 && <Badge count={count} small />}
        </span>
      )}
      <Words>{item.title}</Words>
    </>
  );
  if (item.external) {
    return (
      <li>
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
    <li data-tour={inset ? undefined : menuTour(item)}>
      <Link
        href={item.url}
        aria-current={active ? 'page' : undefined}
        title={wide ? undefined : item.title}
        className={className}
      >
        {inside}
        {wide && (
          <RowEnd>{count > 0 && <Badge count={count} small={false} />}</RowEnd>
        )}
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
  const { wide } = useFrame();
  const here = group.items.some((i) => i.url === current);
  return (
    <li data-group={group.label}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        title={wide ? undefined : group.label}
        onClick={onToggle}
        className={cn(
          ROW,
          'min-h-11 text-base text-sidebar-foreground/85',
          !wide && here && 'bg-sidebar-accent text-sidebar-accent-foreground'
        )}
      >
        <group.icon
          aria-hidden
          className={cn(
            'size-5 shrink-0',
            !wide && here ? 'text-sidebar-primary' : 'opacity-80'
          )}
        />
        <Words>{group.label}</Words>
        {wide && (
          <ChevronRightIcon
            aria-hidden
            className={cn(
              'size-4 shrink-0 opacity-60 transition-transform duration-200',
              open && 'rotate-90'
            )}
          />
        )}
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
  const { wide } = useFrame();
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
      title={wide ? undefined : 'Find anything'}
      onClick={find}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-sidebar-border bg-sidebar-accent/50 px-[0.6875rem] text-sidebar-foreground/75 text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring"
    >
      <SearchIcon aria-hidden className="size-5 shrink-0" />
      <Words>
        <span className="block text-left">Find anything</span>
      </Words>
      {wide && (
        <kbd className="whitespace-nowrap font-sans text-xs">{keys}</kbd>
      )}
    </button>
  );
}

/** How long a group takes to open (`duration-200`), and a frame. */
const OPENED_MS = 220;

/** A row this far from the end of the list is clear of the fade there. */
const CLEAR = 36;

/** Scrolls the menu, only if it must, until this page's own row is in sight. */
function showHere(list: HTMLElement | null) {
  const row = list?.querySelector('[aria-current=page]');
  if (!(row && list)) {
    return;
  }
  const at = row.getBoundingClientRect();
  const edge = list.getBoundingClientRect();
  if (at.bottom > edge.bottom - CLEAR) {
    list.scrollTop += at.bottom - edge.bottom + CLEAR;
  } else if (at.top < edge.top + CLEAR) {
    list.scrollTop -= edge.top - at.top + CLEAR;
  }
}

/** The same for a group that was just opened, as much of it as there is room for. */
function showGroup(list: HTMLElement | null, label: string) {
  const group = list?.querySelector(`[data-group="${label}"]`);
  if (!(group && list)) {
    return;
  }
  const at = group.getBoundingClientRect();
  const edge = list.getBoundingClientRect();
  const below = at.bottom - edge.bottom;
  if (below > -CLEAR) {
    list.scrollBy({
      top: Math.min(below + CLEAR, at.top - edge.top - CLEAR),
      behavior: glideTo(),
    });
  }
}

/** Made small or wide, the menu and the room it takes move as one. */
const WIDE =
  'w-(--rail) transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]';

/**
 * The menu is fixed, and this is its room beside the page. While it was
 * `sticky`, the browser moved the page whenever the keyboard came to it.
 */
export function Rail({ who }: { who: Who }) {
  return (
    <div className={cn(WIDE, 'hidden shrink-0 md:block')}>
      <Inside who={who} />
    </div>
  );
}

function Inside({ who }: { who: Who }) {
  const list = useRef<HTMLDivElement>(null);
  useFadeEnds(list);
  const { wide, setWide } = useFrame();
  const { count: needsCount } = useNeeds();
  const pathname = usePathname();
  const tour = useTour();
  const current = activeUrl(pathname);
  const home = NAV_GROUPS.find((g) => g.items.some((i) => i.url === current));
  const [open, setOpen] = useState<string | null>(home?.label ?? null);

  // Arriving on a page by a link or the Find box opens its group.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page of the same group is another row to show
  useEffect(() => {
    if (home) {
      setOpen(home.label);
    }
    showHere(list.current);
    const later = setTimeout(() => showHere(list.current), OPENED_MS);
    return () => clearTimeout(later);
  }, [home, current]);

  const toggle = (label: string) => {
    if (wide && open === label) {
      setOpen(null);
      return;
    }
    setWide(true);
    setOpen(label);
    setTimeout(() => showGroup(list.current, label), OPENED_MS);
  };

  return (
    <nav
      aria-label="Menu"
      className={cn(
        WIDE,
        'fixed inset-y-0 left-0 z-20 hidden flex-col overflow-hidden bg-sidebar text-sidebar-foreground md:flex'
      )}
    >
      <div className="flex flex-col gap-3 px-3 pt-4 pb-1">
        <div
          className={cn(
            'flex items-center justify-between gap-y-1',
            !wide && 'flex-col'
          )}
        >
          <Link
            href="/"
            aria-label="Kept, home"
            className={cn(
              'rounded-md py-1 text-sidebar-accent-foreground focus-visible:outline-sidebar-ring',
              wide && 'px-3'
            )}
          >
            <Wordmark short={!wide} className={wide ? 'h-[1.625rem]' : 'h-5'} />
          </Link>
          <button
            type="button"
            aria-label={wide ? 'Make the menu small' : 'Show the whole menu'}
            title={wide ? 'Make the menu small' : 'Show the whole menu'}
            onClick={() => setWide(!wide)}
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring"
          >
            <PanelLeftIcon aria-hidden className="size-5" />
          </button>
        </div>
        <FindBox />
      </div>
      <div
        ref={list}
        data-fade-down
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pt-2 pb-6 [scrollbar-color:var(--sidebar-accent)_transparent] [scrollbar-width:thin]"
      >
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
        <ul
          data-tour="menu-more"
          className="mt-4 flex flex-col gap-0.5 border-sidebar-border border-t pt-4"
        >
          {NAV_GROUPS.map((group) => (
            <NavFold
              key={group.label}
              group={group}
              current={current}
              open={wide && open === group.label}
              onToggle={() => toggle(group.label)}
            />
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-1 border-sidebar-border border-t px-3 pt-2 pb-3">
        <button
          type="button"
          data-tour="show-round"
          title={wide ? undefined : 'Show me round'}
          onClick={() => tour('this page')}
          className={cn(ROW, 'min-h-10 text-sidebar-foreground/85 text-sm')}
        >
          <CompassIcon aria-hidden className="size-5 shrink-0 opacity-80" />
          <Words>Show me round</Words>
        </button>
        <div
          className={cn('flex items-center gap-1', !wide && 'flex-col-reverse')}
        >
          <AccountMenu
            start={who}
            page={ACCOUNT_PAGE}
            side="top"
            className={cn(
              ROW,
              'min-h-11 min-w-0 text-sidebar-foreground/85 text-sm',
              wide && 'flex-1'
            )}
          >
            {(now) => (
              <>
                {/* A little bigger than the pictures over it, on their line. */}
                <Face
                  who={now}
                  className="-mx-1 size-7 bg-sidebar-primary text-sidebar-primary-foreground text-sm"
                />
                <Words>
                  <span className="block truncate">{now.name}</span>
                </Words>
              </>
            )}
          </AccountMenu>
          <ThemeButton />
        </div>
      </div>
    </nav>
  );
}
