'use client';

import { sellerAt } from '@/lib/seller-people';
import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon, WifiOffIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useLookAgain } from '../look-again';

type State = 'online' | 'offline' | 'stay' | 'back';

/** What it says for a moment, and what it says next. */
const PASSES: Partial<Record<State, { next: State; ms: number }>> = {
  back: { next: 'online', ms: 2500 },
  stay: { next: 'offline', ms: 4000 },
};

const SAYS: Record<Exclude<State, 'online'>, string> = {
  offline: 'No internet. You can still read this page.',
  stay: 'No internet, so that cannot open yet.',
  back: 'Back online',
};

const CANNOT_OPEN = 'kept:cannot-open';

/** For a tap that opens a page: with no signal it says so, and you stay. */
export function cannotOpen(): boolean {
  if (navigator.onLine) {
    return false;
  }
  window.dispatchEvent(new Event(CANNOT_OPEN));
  return true;
}

const opensAPage = (link: HTMLAnchorElement): boolean =>
  link.origin === window.location.origin &&
  !link.target &&
  link.pathname + link.search !==
    window.location.pathname + window.location.search;

/**
 * Says so when the phone has no signal, before a tap fails. What was loaded
 * stays on screen to read, whatever is tapped: a link would only swap it for
 * an empty page. When the signal returns, the page brings itself up to date.
 */
export function OfflineBar() {
  const lookAgain = useLookAgain();
  const pathname = usePathname();
  const [state, setState] = useState<State>('online');

  useEffect(() => {
    if (!navigator.onLine) {
      setState('offline');
    }
    const off = () => setState('offline');
    const stay = () => setState('stay');
    const on = () => {
      setState('back');
      lookAgain();
    };
    const tap = (e: MouseEvent) => {
      const link = e.target instanceof Element && e.target.closest('a');
      if (link && opensAPage(link) && cannotOpen()) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    window.addEventListener(CANNOT_OPEN, stay);
    // Before the link hears about it.
    window.addEventListener('click', tap, true);
    return () => {
      window.removeEventListener('offline', off);
      window.removeEventListener('online', on);
      window.removeEventListener(CANNOT_OPEN, stay);
      window.removeEventListener('click', tap, true);
    };
  }, [lookAgain]);

  useEffect(() => {
    const passes = PASSES[state];
    if (passes) {
      const done = setTimeout(() => setState(passes.next), passes.ms);
      return () => clearTimeout(done);
    }
  }, [state]);

  // Under the bar on a phone, never over it: Back and Call still work.
  const twoLines = pathname.startsWith('/inbox/') || sellerAt(pathname);
  return (
    <div
      role="status"
      className={cn(
        'pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4 md:top-3',
        twoLines
          ? 'top-[calc(env(safe-area-inset-top)+7.25rem)]'
          : 'top-[calc(env(safe-area-inset-top)+3.75rem)]'
      )}
    >
      {state !== 'online' && (
        <p className="flex animate-rise items-center gap-2 rounded-full bg-foreground px-4 py-2 font-medium text-background text-sm shadow-lg">
          {state === 'back' ? (
            <CheckIcon aria-hidden className="size-4 shrink-0" />
          ) : (
            <WifiOffIcon aria-hidden className="size-4 shrink-0" />
          )}
          {SAYS[state]}
        </p>
      )}
    </div>
  );
}
