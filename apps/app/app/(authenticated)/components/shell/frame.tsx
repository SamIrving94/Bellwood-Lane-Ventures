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
  /** The phone's Menu. */
  menu: boolean;
  setMenu: (open: boolean) => void;
};

const FrameContext = createContext<FrameState>({
  wide: true,
  setWide: () => undefined,
  menu: false,
  setMenu: () => undefined,
});

export const useFrame = () => useContext(FrameContext);

const A_YEAR_S = 60 * 60 * 24 * 365;

/** How wide the rail is, for it and for what stands beside it. */
const RAIL = { wide: '15.5rem', small: '4.25rem' };

export function Frame({
  wideAtStart,
  children,
}: {
  /** How it was left, so nothing jumps when the page arrives. */
  wideAtStart: boolean;
  children: ReactNode;
}) {
  const [wide, setNow] = useState(wideAtStart);
  const [menu, setMenu] = useState(false);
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
    () => ({ wide, setWide, menu, setMenu }),
    [wide, setWide, menu]
  );
  return (
    <FrameContext.Provider value={state}>
      <div
        style={{ '--rail': wide ? RAIL.wide : RAIL.small } as CSSProperties}
        className="flex min-h-dvh w-full"
      >
        {children}
      </div>
    </FrameContext.Provider>
  );
}
