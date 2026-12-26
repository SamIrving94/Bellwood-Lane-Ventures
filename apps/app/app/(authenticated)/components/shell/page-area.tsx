'use client';

import { cn } from '@repo/design-system/lib/utils';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { MobileTabBar, hasTabBar } from '../mobile-tab-bar';
import { MenuSheet } from './menu-sheet';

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
      <main
        id="main"
        className={cn(
          'flex min-w-0 flex-1 flex-col',
          // Room at the bottom for the tabs, where there are any.
          tabBar && 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0'
        )}
      >
        <Inside>{children}</Inside>
      </main>
      {tabBar && <MobileTabBar />}
      <MenuSheet />
    </>
  );
}
