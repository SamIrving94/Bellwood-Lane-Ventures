'use client';

import { cn } from '@repo/design-system/lib/utils';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { MobileTabBar, hasTabBar } from '../mobile-tab-bar';
import { NoticeSpot } from '../notice-spot';
import { MenuSheet } from './menu-sheet';
import { OfflineStrip } from './offline-strip';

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

/** Where the page goes, and on a phone the tabs under it. */
export function PageArea({ children }: { readonly children: ReactNode }) {
  const tabBar = hasTabBar(usePathname());
  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineStrip />
        <main
          id="main"
          className={cn(
            'flex flex-1 flex-col',
            // Room at the bottom for the tabs, where there are any.
            tabBar &&
              'pb-[calc(var(--tabs)+--spacing(2)+env(safe-area-inset-bottom))] md:pb-0'
          )}
        >
          <Inside>{children}</Inside>
        </main>
      </div>
      <NoticeSpot
        level="bottom"
        className={cn(
          'fixed inset-x-3 z-[45] md:right-auto md:bottom-6 md:left-[calc(var(--rail)+2.5rem)] md:w-[26rem]',
          tabBar
            ? 'bottom-[calc(var(--tabs)+--spacing(3)+env(safe-area-inset-bottom))]'
            : 'bottom-[max(0.75rem,env(safe-area-inset-bottom))]'
        )}
      />
      {tabBar && <MobileTabBar />}
      <MenuSheet />
    </>
  );
}
