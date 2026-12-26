import { cn } from '@repo/design-system/lib/utils';
import { Children, type ReactNode } from 'react';
import { PAGE_TITLE_ID, PageBar } from './page-bar';

/**
 * The one frame every page sits in, so the bar, the heading, the margins and
 * the gaps are the same wherever you go.
 */

const WIDTHS = {
  /** Something to read, or one column of settings. */
  text: 'max-w-2xl',
  normal: 'max-w-5xl',
  wide: 'max-w-7xl',
  /** The board: as wide as the screen. */
  full: 'max-w-none',
} as const;

/** Under the bar, down to the bottom of the screen, and no further. */
const FILL =
  'board:h-[calc(100dvh-4.5rem)] board:min-h-[30rem] board:flex-none board:pb-4 md:px-6';

export function Page({
  title,
  intro,
  back,
  actions,
  width = 'normal',
  fill = false,
  className,
  children,
}: {
  title: string;
  /** Under the heading. One or two short sentences: what this page is for. */
  intro?: ReactNode;
  /** The page this one belongs to. */
  back?: { title: string; url: string };
  /** The page's own buttons, in the bar so they stay in reach. */
  actions?: ReactNode;
  width?: keyof typeof WIDTHS;
  /** As tall as the screen where there is room, so its parts scroll alone. */
  fill?: boolean;
  /** For the column under the heading. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <>
      <PageBar title={title} back={back}>
        {actions}
      </PageBar>
      <div
        className={cn('flex w-full flex-1 flex-col', fill && '@container/page')}
      >
        <div
          className={cn(
            'mx-auto flex w-full flex-1 flex-col px-4 split:px-6 pt-1 pb-10 split:pb-6 md:px-8 md:pb-14',
            WIDTHS[width],
            fill && FILL
          )}
        >
          <div className="pb-5 md:pb-6">
            <h1
              id={PAGE_TITLE_ID}
              tabIndex={-1}
              className="font-serif text-3xl leading-tight tracking-[-0.01em] outline-none [overflow-wrap:anywhere] md:text-4xl"
            >
              {title}
            </h1>
            {intro && (
              <div className="mt-1.5 max-w-2xl text-pretty text-base text-muted-foreground">
                {intro}
              </div>
            )}
          </div>
          <div className={cn('flex min-h-0 flex-1 flex-col gap-6', className)}>
            {children}
          </div>
        </div>
      </div>
    </>
  );
}

/** A named block on a page: the heading, an optional line under it, the rest. */
export function Section({
  title,
  intro,
  side,
  id,
  className,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  /** A link or a button at the end of the heading's line. */
  side?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 className="font-semibold text-lg">{title}</h2>
          {intro && (
            <p className="mt-0.5 max-w-2xl text-muted-foreground text-sm">
              {intro}
            </p>
          )}
        </div>
        {side}
      </div>
      {children}
    </section>
  );
}

/** A white card. Rows that run edge to edge set `flush`. */
export function Panel({
  id,
  flush = false,
  className,
  children,
}: {
  /** For a link straight to it. */
  id?: string;
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      className={cn(
        'rounded-2xl border bg-card text-card-foreground shadow-xs',
        flush ? 'overflow-hidden' : 'p-5',
        className
      )}
    >
      {children}
    </div>
  );
}

/** How many fit side by side before each is too narrow for its number. */
const ONE_ROW = {
  three: '@lg:auto-cols-fr @lg:grid-flow-col @lg:grid-cols-none',
  four: '@2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-cols-none',
};

/**
 * Big numbers side by side: two to a row on a phone, one row where there is
 * room, and one under another when the text is very large.
 */
export function Stats({ children }: { children: ReactNode }) {
  const many = Children.toArray(children).length > 3;
  return (
    <div className="@container">
      <div
        className={cn(
          'grid grid-cols-[repeat(auto-fit,minmax(min(max(8.5rem,34%),100%),1fr))] gap-3 md:gap-4',
          '@lg:[&>:last-child:nth-child(odd)]:col-span-1 [&>:last-child:nth-child(odd)]:col-span-full @lg:[&>:only-child]:max-w-72',
          many ? ONE_ROW.four : ONE_ROW.three
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** A big number with what it counts under it. */
export function Stat({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <Panel className={cn('flex flex-col gap-1 p-4 md:p-5', className)}>
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="font-semibold text-2xl tabular-nums leading-tight">
        {value}
      </p>
      {hint && <p className="text-muted-foreground text-sm">{hint}</p>}
    </Panel>
  );
}
