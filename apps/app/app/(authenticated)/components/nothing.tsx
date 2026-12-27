import { glued } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import type { ReactNode } from 'react';
import { Panel } from './page-frame';

/** What a list says when it is empty: why, and what to do about it. */
export function Nothing({
  title,
  hint,
  className,
  children,
}: {
  title: string;
  hint?: ReactNode;
  className?: string;
  /** A button, or two. */
  children?: ReactNode;
}) {
  return (
    <Panel
      className={cn(
        'flex animate-appear flex-col items-center gap-1 px-5 py-9 text-center',
        className
      )}
    >
      <p className="font-semibold text-lg">{title}</p>
      {hint && (
        <p className="max-w-md text-balance text-base text-muted-foreground">
          {glued(hint)}
        </p>
      )}
      {children && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {children}
        </div>
      )}
    </Panel>
  );
}
