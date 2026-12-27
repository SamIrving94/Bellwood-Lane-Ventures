'use client';

import type { Tour, TourId } from '@/app/(authenticated)/guide/tours';
import { detailsPath, sellerAt } from '@/lib/seller-people';
import { usePathname } from 'next/navigation';
import {
  type ComponentType,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { openPage } from '../layers';
import { tell, tryingAgain } from '../notice';
import { useFrame } from '../shell/frame';
import { inSight } from './in-sight';

/**
 * A tour points at the real page, one thing at a time. It opens the page it
 * is about first, waits for it, and ends when you go somewhere else. The
 * words and the drawing are only fetched when somebody asks for one.
 */

type Start = (id: TourId | 'this page', url?: string) => void;

const TourContext = createContext<Start>(() => undefined);

export const useTour = () => useContext(TourContext);

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A slow page gets this long. */
const LONGEST_WAIT_MS = 12_000;
/** A page fades in, and the phone's menu slides away. */
const SETTLE_MS = 350;

export function TourProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { wide, setWide, both } = useFrame();
  const [on, setOn] = useState<{
    tour: Tour;
    path: string;
    turn: number;
    Over: ComponentType<{ tour: Tour; onEnd: () => void }>;
  } | null>(null);
  /** Only the last one asked for may start. */
  const turn = useRef(0);
  const here = useRef(path);
  useEffect(() => {
    here.current = path;
  }, [path]);

  const start = useCallback<Start>(
    async (id, at) => {
      turn.current += 1;
      tryingAgain(turn);
      const mine = turn.current;
      const from = here.current;
      try {
        const [{ TOURS, tourFor }, { TourOver }] = await Promise.all([
          import('@/app/(authenticated)/guide/tours'),
          import('./tour-over'),
        ]);
        const which = id === 'this page' ? tourFor(from) : id;
        const tour = TOURS[which];
        const asked = id === 'this page' ? from : (at ?? tour.url ?? from);
        // With room for both halves, a seller is one page.
        const seller = both && asked !== from ? sellerAt(asked) : null;
        const url = seller ? detailsPath(seller.dealId) : asked;
        if (which === 'menu' && !wide) {
          setWide(true);
        }
        if (url !== from) {
          openPage(url);
        }
        const until = Date.now() + LONGEST_WAIT_MS;
        while (
          !(here.current === url && tour.steps.some((s) => inSight(s.at)))
        ) {
          // Something else was asked for, or they went somewhere else.
          if (
            mine !== turn.current ||
            ![url, from].includes(here.current) ||
            Date.now() > until
          ) {
            return;
          }
          await pause(80);
        }
        await pause(SETTLE_MS);
        if (mine === turn.current && here.current === url) {
          setOn({ tour, path: url, turn: mine, Over: TourOver });
        }
      } catch {
        tell('That tour did not load. Try again.', { as: 'bad', about: turn });
      }
    },
    [wide, setWide, both]
  );

  const end = useCallback(() => setOn(null), []);

  return (
    <TourContext.Provider value={start}>
      {children}
      {on && on.path === path && (
        <on.Over key={on.turn} tour={on.tour} onEnd={end} />
      )}
    </TourContext.Provider>
  );
}
