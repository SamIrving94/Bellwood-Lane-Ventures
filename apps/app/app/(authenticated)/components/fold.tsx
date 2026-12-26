'use client';

import { cn } from '@repo/design-system/lib/utils';
import { type ReactNode, useState } from 'react';

/**
 * Opens and closes by its height, whatever is inside. What is inside only
 * exists while it can be seen, so a long list of closed rows stays light.
 */
export function Fold({
  open,
  id,
  className,
  children,
}: {
  open: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const [here, setHere] = useState(open);
  if (open && !here) {
    setHere(true);
  }
  return (
    <div
      id={id}
      inert={!open}
      onTransitionEnd={(e) => {
        if (!open && e.target === e.currentTarget) {
          setHere(false);
        }
      }}
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-[220ms]',
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        className
      )}
    >
      <div className="min-h-0 overflow-hidden">{here && children}</div>
    </div>
  );
}
