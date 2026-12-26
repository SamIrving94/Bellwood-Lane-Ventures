'use client';

import { cn } from '@repo/design-system/lib/utils';
import { usePathname } from 'next/navigation';
import { PageBar } from '../page-bar';
import { Panel } from '../page-frame';
import { MAIN_NAV, NAV_GROUPS, activeUrl } from './nav';

/**
 * What shows between a tap and a page. The bar and the page's name are there
 * at once, in the place they will stay. The grey shapes match what is coming,
 * and wait a quarter of a second, so a quick page never flashes them.
 */

export const Bone = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn('block animate-shimmer rounded-md bg-muted', className)}
  />
);

const WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-1/3', 'w-3/5', 'w-2/5'];

export function RowBones({ rows = 6 }: { rows?: number }) {
  return (
    <Panel flush>
      <ul className="divide-y">
        {WIDTHS.concat(WIDTHS)
          .slice(0, rows)
          .map((width, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of shapes
            <li key={i} className="flex items-center gap-3 px-4 py-4">
              <Bone className="size-10 shrink-0 rounded-full" />
              <span className="flex-1 space-y-2">
                <Bone className={cn('h-4', width)} />
                <Bone className="h-3.5 w-4/5" />
              </span>
            </li>
          ))}
      </ul>
    </Panel>
  );
}

const Said = () => <output className="sr-only">Loading</output>;

function HomeBones() {
  return (
    <>
      <PageBar title="" brand />
      <div className="@container w-full">
        <Said />
        <div className="mx-auto @4xl:grid w-full @4xl:max-w-[66rem] max-w-2xl animate-late @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:gap-12 @4xl:px-8 px-4 pt-1">
          <div className="space-y-6">
            <div className="space-y-2.5 pt-1">
              <Bone className="h-5 w-40" />
              <Bone className="h-8 w-64 md:h-10" />
            </div>
            <Bone className="h-14 rounded-full" />
            <div className="space-y-2.5">
              <Bone className="h-5 w-36" />
              <RowBones />
            </div>
          </div>
          <div className="@4xl:block hidden space-y-2.5 pt-3">
            <Bone className="h-5 w-28" />
            <RowBones rows={3} />
          </div>
        </div>
      </div>
    </>
  );
}

function ThreadBones() {
  const bubbles = [
    'h-14 w-3/5',
    'ml-auto h-20 w-2/3',
    'h-10 w-2/5',
    'ml-auto h-14 w-1/2',
    'h-24 w-2/3',
  ];
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-[max(env(safe-area-inset-top),0.5rem)]">
      <Said />
      <div className="animate-late">
        <div className="flex h-16 items-center gap-3">
          <Bone className="size-9 rounded-full" />
          <span className="space-y-2">
            <Bone className="h-4 w-36" />
            <Bone className="h-3.5 w-24" />
          </span>
        </div>
        <div className="mt-6 space-y-5">
          {bubbles.map((shape) => (
            <Bone key={shape} className={cn('rounded-2xl', shape)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PanelBones() {
  return (
    <div className="animate-late space-y-4">
      <Panel className="space-y-3">
        <Bone className="h-4 w-40" />
        <Bone className="h-3.5 w-full" />
        <Bone className="h-3.5 w-4/5" />
      </Panel>
      <RowBones rows={4} />
    </div>
  );
}

const LISTS = new Set(['/pipeline', '/inbox', '/leads', '/auctions']);

export function PageLoading() {
  const pathname = usePathname();
  if (pathname === '/') {
    return <HomeBones />;
  }
  if (pathname.startsWith('/inbox/')) {
    return <ThreadBones />;
  }
  const url = activeUrl(pathname);
  const known = [...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)].find(
    (item) => item.url === url
  );
  // Only the page itself has the menu's name. One inside it has its own, and
  // a wrong title for half a second is worse than none.
  const title = known && pathname === url ? known.title : null;
  return (
    <>
      <PageBar title={title ?? ''} />
      <div className="mx-auto w-full max-w-5xl px-4 pt-1 md:px-8">
        <Said />
        <div className="pb-6">
          {title ? (
            <p className="font-serif text-3xl leading-tight tracking-[-0.01em] md:text-4xl">
              {title}
            </p>
          ) : (
            <Bone className="h-9 w-56 animate-late" />
          )}
        </div>
        {LISTS.has(pathname) ? (
          <div className="animate-late">
            <RowBones rows={8} />
          </div>
        ) : (
          <PanelBones />
        )}
      </div>
    </>
  );
}
