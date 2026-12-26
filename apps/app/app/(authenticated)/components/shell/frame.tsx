'use client';

import {
  type CSSProperties,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { RAIL_COOKIE } from './nav';

/**
 * What every page sits in: the forest rail beside it on a computer
 * (rail.tsx), and the tabs and the Menu on a phone (mobile-tab-bar.tsx,
 * menu-sheet.tsx). This holds which of them is open.
 */

type FrameState = {
  /** The rail with its words. Without them it is a strip of pictures. */
  wide: boolean;
  setWide: (wide: boolean) => void;
  /** Room for a seller's messages and details side by side: one page. */
  both: boolean;
  /** The phone's Menu. */
  menu: boolean;
  setMenu: (open: boolean) => void;
};

const FrameContext = createContext<FrameState>({
  wide: true,
  setWide: () => undefined,
  both: false,
  menu: false,
  setMenu: () => undefined,
});

export const useFrame = () => useContext(FrameContext);

const A_YEAR_S = 60 * 60 * 24 * 365;

/** How wide the rail is, in rem, for it and for what stands beside it. */
const RAIL = { wide: 15.5, small: 4.25 };

/**
 * How wide the page beside it has to be for both halves of a seller, in rem:
 * the number in `both:` (styles.css), and one more for a scrollbar.
 */
const BOTH_HALVES = 61;

function useWindowOf(rem: number, guess: boolean): boolean {
  const query = `(min-width: ${rem}rem)`;
  const watch = useCallback(
    (heard: () => void) => {
      const room = window.matchMedia(query);
      room.addEventListener('change', heard);
      return () => room.removeEventListener('change', heard);
    },
    [query]
  );
  return useSyncExternalStore(
    watch,
    () => window.matchMedia(query).matches,
    () => guess
  );
}

export function Frame({
  wideAtStart,
  phone,
  children,
}: {
  /** How it was left, so nothing jumps when the page arrives. */
  wideAtStart: boolean;
  /** What the browser says it is, until the page can measure itself. */
  phone: boolean;
  children: ReactNode;
}) {
  const [wide, setNow] = useState(wideAtStart);
  const [menu, setMenu] = useState(false);
  const rail = wide ? RAIL.wide : RAIL.small;
  const both = useWindowOf(rail + BOTH_HALVES, !phone);
  const setWide = useCallback((to: boolean) => {
    setNow(to);
    document.cookie = `${RAIL_COOKIE}=${to}; path=/; max-age=${A_YEAR_S}`;
  }, []);

  // Ctrl+B, or Cmd+B on a Mac: what most programs with a side menu use.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setWide(!wide);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wide, setWide]);

  const state = useMemo(
    () => ({ wide, setWide, both, menu, setMenu }),
    [wide, setWide, both, menu]
  );
  return (
    <FrameContext.Provider value={state}>
      <div
        style={{ '--rail': `${rail}rem` } as CSSProperties}
        className="flex min-h-dvh w-full"
      >
        {children}
      </div>
    </FrameContext.Provider>
  );
}
