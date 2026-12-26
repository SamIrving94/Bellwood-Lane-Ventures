'use client';

import type { ReactNode } from 'react';

/** A link to a folded row further down the page, that opens it as well. */
export function OpenRowLink({
  to,
  className,
  children,
}: { to: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={`#${to}`}
      onClick={(e) => {
        const row = document.getElementById(to);
        if (!(row instanceof HTMLDetailsElement)) {
          return;
        }
        e.preventDefault();
        row.open = true;
        const calm = window.matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches;
        row.scrollIntoView({
          behavior: calm ? 'auto' : 'smooth',
          block: 'start',
        });
        row.querySelector('summary')?.focus({ preventScroll: true });
      }}
      className={className}
    >
      {children}
    </a>
  );
}
