'use client';

import { cn } from '@repo/design-system/lib/utils';
import { Children, type ReactNode, useState } from 'react';
import { buttonStyle } from './seller/button-style';

/**
 * The first few of a long list, and a button for the rest. It says how many
 * there are, so nobody wonders whether that was everything.
 */
export function ShowMore({
  first,
  what,
  className,
  more: moreStyle = 'mt-3 w-full',
  children,
}: {
  /** How many to show before the button. */
  first: number;
  /** What there are more of: "emails". */
  what: string;
  /** For the list. */
  className?: string;
  /** For the button. */
  more?: string;
  children: ReactNode;
}) {
  const [all, setAll] = useState(false);
  const items = Children.toArray(children);
  const more = items.length - first;
  // One hidden row and a button to show it is longer than the row.
  const fold = more > 1 && !all;
  return (
    <>
      <ul className={className}>{fold ? items.slice(0, first) : items}</ul>
      {fold && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className={cn(buttonStyle(false), moreStyle)}
        >
          Show {more} more {what}
        </button>
      )}
    </>
  );
}
