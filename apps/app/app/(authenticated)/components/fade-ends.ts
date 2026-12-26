'use client';

import { type RefObject, useEffect } from 'react';

/**
 * A row that slides sideways fades at the end where there is more of it, so a
 * word cut in half reads as "slide me" and not as a mistake (`data-fade` in
 * styles.css).
 */
export function useFadeEnds(row: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = row.current;
    if (!el) {
      return;
    }
    const look = () => {
      const before = el.scrollLeft > 1;
      const after = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      el.dataset.fade = `${before ? 'start' : ''} ${after ? 'end' : ''}`;
    };
    look();
    el.addEventListener('scroll', look, { passive: true });
    const size = new ResizeObserver(look);
    size.observe(el);
    for (const child of el.children) {
      size.observe(child);
    }
    return () => {
      el.removeEventListener('scroll', look);
      size.disconnect();
    };
  }, [row]);
}
