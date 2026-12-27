import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** A whole page that says one thing, and what to do about it. */
export function MessagePage({
  icon: Icon,
  title,
  children,
  actions,
  small,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  small?: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 animate-appear flex-col items-center justify-center px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Icon aria-hidden className="size-7" />
      </span>
      <h1 className="mt-5 font-serif text-3xl leading-tight">{title}</h1>
      <div className="mt-2 text-balance text-base text-muted-foreground">
        {children}
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>
      {small && (
        <p className="mt-8 text-muted-foreground text-sm tabular-nums">
          {small}
        </p>
      )}
    </div>
  );
}

/** The two button shapes these pages use. */
export const MAIN_ACTION =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-semibold text-base text-primary-foreground hover:bg-primary/90 disabled:opacity-60';
export const SIDE_ACTION =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border bg-card px-5 font-semibold text-base hover:bg-accent';
