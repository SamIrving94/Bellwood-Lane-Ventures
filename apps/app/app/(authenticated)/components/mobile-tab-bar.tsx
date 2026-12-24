'use client';

import { useSidebar } from '@repo/design-system/components/ui/sidebar';
import {
  HomeIcon,
  KanbanIcon,
  MenuIcon,
  MessagesSquareIcon,
  TargetIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * The phone app's tab bar (founders, 20 Dec 2026). Phones only: on a
 * computer the sidebar does this job. Four big targets for a thumb, plus
 * Menu for everything else (it opens the sidebar).
 */

const TABS = [
  { href: '/', label: 'Home', icon: HomeIcon, exact: true, badge: true },
  { href: '/pipeline', label: 'Pipeline', icon: KanbanIcon, exact: false },
  { href: '/inbox', label: 'Inbox', icon: MessagesSquareIcon, exact: false },
  { href: '/leads', label: 'Scout', icon: TargetIcon, exact: false },
] as const;

/**
 * A conversation has its own bar at the bottom: the box to type in. It has a
 * Back button instead, and one job at a time is the point.
 */
export const hasTabBar = (pathname: string): boolean =>
  !pathname.startsWith('/inbox/');

export function MobileTabBar({ needsCount = 0 }: { needsCount?: number }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map((t) => {
          const active = t.exact
            ? pathname === t.href
            : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs ${
                  active
                    ? 'font-semibold text-primary'
                    : 'text-muted-foreground'
                }`}
              >
                <t.icon className="h-6 w-6" />
                {t.label}
                {'badge' in t && t.badge && needsCount > 0 && (
                  <span className="absolute top-2 left-[calc(50%+6px)] flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 font-medium text-[10px] text-white">
                    {needsCount > 99 ? '99+' : needsCount}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={() => setOpenMobile(true)}
            className="flex h-16 w-full flex-col items-center justify-center gap-1 text-muted-foreground text-xs"
          >
            <MenuIcon className="h-6 w-6" />
            Menu
          </button>
        </li>
      </ul>
    </nav>
  );
}
