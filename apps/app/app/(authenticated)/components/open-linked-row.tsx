'use client';

import { useEffect } from 'react';
import { tell } from './notice';

/**
 * Opens the folded row a link to this page points at (`/actions#abc`), and
 * puts the reader there. Without it they land at the top of a closed list.
 */
export function OpenLinkedRow({
  gone,
}: {
  /** Said when the row is not here any more. */
  gone?: string;
}) {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) {
        return;
      }
      const row = document.getElementById(id);
      if (row instanceof HTMLDetailsElement) {
        row.open = true;
        row.scrollIntoView({ block: 'start' });
        row.querySelector('summary')?.focus({ preventScroll: true });
      } else if (!row && gone) {
        tell(gone);
      }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [gone]);
  return null;
}
