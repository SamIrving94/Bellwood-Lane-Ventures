import { ArrowUpRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { QUIET_BUTTON } from './seller/button-style';

/** A link that leaves Kept, in a tab of its own so this page is still here. */
export function OutsideLink({
  href,
  className = QUIET_BUTTON,
  children,
}: { href: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
      <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
