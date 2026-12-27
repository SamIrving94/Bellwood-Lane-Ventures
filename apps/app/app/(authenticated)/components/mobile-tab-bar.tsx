'use client';

import { homeAt } from '@/lib/scout-ask';
import { sellerAt } from '@/lib/seller-people';
import { cn } from '@repo/design-system/lib/utils';
import { type LucideIcon, MenuIcon } from 'lucide-react';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useNeeds } from './seller/needs-context';
import { useFrame } from './shell/frame';
import { MAIN_NAV, activeUrl, badgeText, menuTour } from './shell/nav';

/**
 * The phone app's tab bar (founders, 20 Dec 2026). Phones only: on a computer
 * the sidebar does this job. The same four pages as the top of the menu, plus
 * Menu for everything else.
 */

/**
 * A person, or a scouted home, is a place you go into and come back from.
 * What you do there is at the bottom instead: the box to type in, or what we
 * think of the home. Back is at the top.
 */
export const hasTabBar = (pathname: string): boolean =>
  !(pathname.startsWith('/inbox/') || sellerAt(pathname) || homeAt(pathname));

function Tab({
  icon: Icon,
  label,
  active,
  count = 0,
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
  count?: number;
}) {
  return (
    <>
      <span
        className={cn(
          'relative flex h-[min(2rem,10vw)] w-[min(3.5rem,90%)] items-center justify-center rounded-full transition-colors duration-200',
          active && 'bg-accent'
        )}
      >
        <Icon
          aria-hidden
          className="size-[min(1.375rem,7vw)]"
          strokeWidth={active ? 2.25 : 1.9}
        />
        {count > 0 && (
          // On the icon's corner, half its width from the middle.
          <span className="-top-1.5 absolute left-[calc(50%+min(0.6875rem,3.5vw)-0.375rem)] flex h-5 min-w-5 items-center justify-center rounded-full bg-bad px-1 font-semibold text-[min(0.8125rem,4.2vw)] text-destructive-foreground tabular-nums leading-none ring-2 ring-background">
            {badgeText(count)}
            <span className="sr-only"> need you</span>
          </span>
        )}
      </span>
      {label}
    </>
  );
}

/** Lights up the moment it is tapped, before the page has arrived. */
function LinkTab(props: Parameters<typeof Tab>[0]) {
  const { pending } = useLinkStatus();
  return <Tab {...props} active={props.active || pending} />;
}

// The bar stops growing where five words would run into each other, so with
// very large text it does not fill the screen either.
const CELL =
  'flex h-(--tabs) w-full flex-col items-center justify-center gap-0.5 text-[min(0.75rem,4.2vw)] outline-offset-[-4px]';

export function MobileTabBar() {
  const { count: needsCount } = useNeeds();
  const current = activeUrl(usePathname());
  const { menu, setMenu } = useFrame();
  const inMain = MAIN_NAV.some((t) => t.url === current);

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {MAIN_NAV.map((t) => {
          const active = t.url === current;
          return (
            <li key={t.url} data-tour={menuTour(t)}>
              <Link
                href={t.url}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  CELL,
                  active
                    ? 'font-semibold text-link'
                    : 'font-medium text-muted-foreground'
                )}
              >
                <LinkTab
                  icon={t.icon}
                  label={t.title}
                  active={active}
                  count={t.hasBadge ? needsCount : 0}
                />
              </Link>
            </li>
          );
        })}
        <li data-tour="menu">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
            className={cn(
              CELL,
              inMain
                ? 'font-medium text-muted-foreground'
                : 'font-semibold text-link'
            )}
          >
            <Tab icon={MenuIcon} label="Menu" active={!inMain} />
          </button>
        </li>
      </ul>
    </nav>
  );
}
