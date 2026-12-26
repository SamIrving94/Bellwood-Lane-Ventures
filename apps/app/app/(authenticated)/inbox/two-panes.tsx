'use client';

import { cn } from '@repo/design-system/lib/utils';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * The list on the left, the open conversation on the right, and each scrolls
 * alone. With no room for both (a tablet held upright) it is one or the
 * other, as on a phone.
 */
export function TwoPanes({
  list,
  children,
}: { list: ReactNode; children: ReactNode }) {
  const open = usePathname() !== '/inbox';
  return (
    <div className="@container/inbox flex w-full flex-1 flex-col">
      <div className="split:flex split:h-[calc(100dvh-1rem)]">
        <section
          aria-label="Conversations"
          className={cn(
            'split:block split:w-[22.5rem] split:shrink-0 split:overflow-y-auto split:overscroll-contain split:rounded-l-xl split:border-r split:bg-well dark:split:bg-background',
            open && 'hidden'
          )}
        >
          {list}
        </section>
        <div
          className={cn('split:block min-w-0 split:flex-1', !open && 'hidden')}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
