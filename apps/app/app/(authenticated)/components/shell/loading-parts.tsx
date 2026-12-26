'use client';

import { homeAt } from '@/lib/scout-ask';
import { sellerAt } from '@/lib/seller-people';
import { usePathname } from 'next/navigation';
import { CardBones } from '../../leads/components/card-bones';
import { ScoutedHomeLoading } from '../../leads/components/home-loading';
import { PageBar } from '../page-bar';
import { Panel } from '../page-frame';
import { PersonLoading } from '../person/person-loading';
import { Bone, Loading, RowBones } from './bones';
import { MAIN_NAV, NAV_GROUPS, activeUrl } from './nav';

/**
 * What shows between a tap and a page. The bar and the page's name are there
 * at once, in the place they will stay. The grey shapes match what is coming,
 * and wait a quarter of a second, so a quick page never flashes them.
 */

function HomeBones() {
  return (
    <>
      <PageBar title="" brand />
      <div className="@container w-full">
        <Loading />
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

const LISTS = new Set(['/pipeline', '/inbox', '/auctions']);

export function PageLoading() {
  const pathname = usePathname();
  if (pathname === '/') {
    return <HomeBones />;
  }
  const seller = sellerAt(pathname);
  if (seller || pathname.startsWith('/inbox/')) {
    return <PersonLoading {...seller} />;
  }
  if (homeAt(pathname)) {
    return <ScoutedHomeLoading />;
  }
  const url = activeUrl(pathname);
  const known = [...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)].find(
    (item) => item.url === url
  );
  // Only the page itself has the menu's name. One inside it has its own, and
  // a wrong title for half a second is worse than none.
  const title = known && pathname === url ? known.title : null;
  return (
    // Beside the Inbox list there is nothing to wait for: it has its own.
    <div className="split:hidden">
      <PageBar title={title ?? ''} />
      <div className="mx-auto w-full max-w-5xl px-4 pt-1 md:px-8">
        <Loading />
        <div className="pb-6">
          {title ? (
            <p className="font-serif text-3xl leading-tight tracking-[-0.01em] md:text-4xl">
              {title}
            </p>
          ) : (
            <Bone className="h-9 w-56 animate-late" />
          )}
        </div>
        {pathname === '/leads' ? (
          <CardBones />
        ) : LISTS.has(pathname) ? (
          <div className="animate-late">
            <RowBones rows={8} />
          </div>
        ) : (
          <PanelBones />
        )}
      </div>
    </div>
  );
}
