'use client';

import { CheckIcon, WifiOffIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

type State = 'online' | 'offline' | 'back';

/**
 * Says so when the phone has no signal, before a tap fails. What was loaded
 * stays on screen to read. When the signal returns, the page brings itself up
 * to date.
 */
export function OfflineBar() {
  const router = useRouter();
  const [state, setState] = useState<State>('online');

  useEffect(() => {
    if (!navigator.onLine) {
      setState('offline');
    }
    const off = () => setState('offline');
    const on = () => {
      setState('back');
      router.refresh();
    };
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    return () => {
      window.removeEventListener('offline', off);
      window.removeEventListener('online', on);
    };
  }, [router]);

  useEffect(() => {
    if (state !== 'back') {
      return;
    }
    const done = setTimeout(() => setState('online'), 2500);
    return () => clearTimeout(done);
  }, [state]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[60] flex justify-center px-4"
    >
      {state !== 'online' && (
        <p className="flex animate-rise items-center gap-2 rounded-full bg-foreground px-4 py-2 font-medium text-background text-sm shadow-lg">
          {state === 'offline' ? (
            <>
              <WifiOffIcon aria-hidden className="size-4" />
              No internet. You can still read this page.
            </>
          ) : (
            <>
              <CheckIcon aria-hidden className="size-4" />
              Back online
            </>
          )}
        </p>
      )}
    </div>
  );
}
