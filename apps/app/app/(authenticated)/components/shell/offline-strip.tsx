'use client';

import { cn } from '@repo/design-system/lib/utils';
import { CheckIcon, CloudOffIcon, WifiOffIcon } from 'lucide-react';
import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useLookAgain } from '../look-again';
import { tell } from '../notice';
import { howManyWait, watchTaps } from '../seller/kept-taps';
import { thisDevice } from '../this-device';

/** For a tap that opens a page: with no signal it says so, and you stay. */
export function cannotOpen(): boolean {
  if (navigator.onLine) {
    return false;
  }
  const takeBack = tell('No internet, so that cannot open yet.');
  // Now it can.
  window.addEventListener('online', takeBack, { once: true });
  return true;
}

const opensAPage = (link: HTMLAnchorElement): boolean =>
  link.origin === window.location.origin &&
  !link.target &&
  link.pathname + link.search !==
    window.location.pathname + window.location.search;

const watchSignal = (tellMe: () => void) => {
  window.addEventListener('online', tellMe);
  window.addEventListener('offline', tellMe);
  return () => {
    window.removeEventListener('online', tellMe);
    window.removeEventListener('offline', tellMe);
  };
};

const BACK_MS = 2500;

/** True for a moment once the signal is back. */
function useBack(online: boolean) {
  const [was, setWas] = useState(online);
  const [back, setBack] = useState(false);
  if (online !== was) {
    setWas(online);
    setBack(online);
  }
  useEffect(() => {
    if (back) {
      const done = setTimeout(() => setBack(false), BACK_MS);
      return () => clearTimeout(done);
    }
  }, [back]);
  return back;
}

const results = (n: number) => (n === 1 ? '1 result is' : `${n} results are`);

/** How things stand between this phone and Kept. Null: nothing to say. */
function wordsFor(online: boolean, waiting: number, back: boolean) {
  if (!online) {
    return waiting > 0
      ? `No internet. ${results(waiting)} kept on this ${thisDevice()}.`
      : 'No internet. You can still read this page.';
  }
  if (waiting > 0) {
    return `${results(waiting)} not saved yet. Trying again.`;
  }
  return back ? 'Back online' : null;
}

/** Tells every bar how far down to stand, while the strip opens and shuts. */
function useStripHeight(strip: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const el = strip.current;
    const html = document.documentElement;
    if (!(on && el)) {
      return;
    }
    const measure = () =>
      html.style.setProperty('--strip', `${el.offsetHeight}px`);
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    html.dataset.strip = '';
    return () => {
      watch.disconnect();
      html.style.removeProperty('--strip');
      delete html.dataset.strip;
    };
  }, [strip, on]);
}

/**
 * A line across the top of the page while the phone has no signal, or holds
 * something that is not saved yet. The page moves down for it, so it covers
 * nothing.
 *
 * What was loaded stays on screen to read, whatever is tapped: a link would
 * only swap it for an empty page. When the signal returns, the page brings
 * itself up to date.
 */
export function OfflineStrip() {
  const lookAgain = useLookAgain();
  const online = useSyncExternalStore(
    watchSignal,
    () => navigator.onLine,
    () => true
  );
  const waiting = useSyncExternalStore(watchTaps, howManyWait, () => 0);
  const back = useBack(online);
  const words = wordsFor(online, waiting, back);
  const strip = useRef<HTMLDivElement>(null);
  useStripHeight(strip, words !== null);

  useEffect(() => {
    const tap = (e: MouseEvent) => {
      const link = e.target instanceof Element && e.target.closest('a');
      if (link && opensAPage(link) && cannotOpen()) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('online', lookAgain);
    // Before the link hears about it.
    window.addEventListener('click', tap, true);
    return () => {
      window.removeEventListener('online', lookAgain);
      window.removeEventListener('click', tap, true);
    };
  }, [lookAgain]);

  const Icon = online ? (waiting > 0 ? CloudOffIcon : CheckIcon) : WifiOffIcon;
  return (
    <div ref={strip} role="status" className="sticky top-0 z-[31] shrink-0">
      {words && (
        <p
          className={cn(
            'flex animate-appear items-center justify-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 text-center font-medium text-sm leading-snug',
            online && waiting === 0
              ? 'bg-good-tint text-good-ink'
              : 'bg-warn-tint text-warn-ink'
          )}
        >
          <Icon aria-hidden className="size-4 shrink-0" />
          {words}
        </p>
      )}
    </div>
  );
}
