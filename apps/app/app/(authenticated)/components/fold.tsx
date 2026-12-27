'use client';

import { cn } from '@repo/design-system/lib/utils';
import { type ReactNode, useState } from 'react';

/**
 * Opens and closes by its height, whatever is inside. What is inside only
 * exists while it can be seen, so a long list of closed rows stays light. It
 * is cut off at the edges only while it moves, so a card in it can have a
 * shadow.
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
  const [still, setStill] = useState(true);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    setStill(false);
    if (open) {
      setHere(true);
    }
  }
  return (
    <div
      id={id}
      inert={!open}
      onTransitionEnd={(e) => {
        if (
          e.target === e.currentTarget &&
          e.propertyName === 'grid-template-rows'
        ) {
          setHere(open);
          setStill(true);
        }
      }}
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-[220ms]',
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        className
      )}
    >
      <div
        className={cn('min-h-0 min-w-0', !(open && still) && 'overflow-hidden')}
      >
        {here && children}
      </div>
    </div>
  );
}
