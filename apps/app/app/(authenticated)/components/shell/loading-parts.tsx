'use client';

import { homeAt } from '@/lib/scout-ask';
import { sellerAt } from '@/lib/seller-people';
import { glued } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import { usePathname } from 'next/navigation';
import { Fragment, type ReactNode } from 'react';
import { HomeCardBones, LotCardBones } from '../../leads/components/card-bones';
import { ScoutedHomeLoading } from '../../leads/components/home-loading';
import { BoardBones } from '../../pipeline/components/board-bones';
import { BackLink } from '../back-link';
import { PageBar } from '../page-bar';
import {
  HEADING,
  INTRO,
  OVER_THE_HEADING,
  Panel,
  UNDER_THE_HEADING,
  pageColumn,
} from '../page-frame';
import { HOME_GRID, MARGINS, WIDTHS } from '../page-widths';
import { PersonLoading } from '../person/person-loading';
import {
  Bone,
  IntroBones,
  LineBones,
  Loading,
  NumberBones,
  RowBones,
  SearchAndPickBones,
  SearchBones,
  SectionBones,
  TabBones,
  WordBone,
} from './bones';
import { Late } from './late';
import { type Looks, type Part, looksOf } from './page-shapes';

/**
 * What shows between a tap and a page. The bar, the page's name and the words
 * under it are there at once, in the place they will stay. The grey shapes
 * match what is coming, and wait a quarter of a second, so a quick page never
 * flashes them.
 */

function HomeBones() {
  return (
    <>
      <PageBar title="" brand />
      <div className="@container w-full">
        <Loading />
        <Late className={HOME_GRID}>
          <div className="flex flex-col gap-6">
            <div>
              <p className="text-lg leading-[max(1.4em,--spacing(7))]">
                <WordBone className="w-40" />
              </p>
              <p className={HEADING}>
                <WordBone className="w-64" />
              </p>
            </div>
            <Bone className="h-14 rounded-full" />
            <div>
              <Bone className="mb-3 h-5 w-36" />
              <LineBones />
            </div>
          </div>
          <div className="@4xl:block hidden @4xl:pt-9.5">
            <Bone className="mb-3 h-5 w-28" />
            <LineBones rows={3} pictures={false} />
          </div>
        </Late>
      </div>
    </>
  );
}

/** Going through them one at a time: how far you are, and one person. */
function OneBones({ title, back }: Looks) {
  return (
    <>
      <PageBar title={title ?? ''} back={back} width="text" pinned waiting />
      <Loading />
      <Late className={cn(MARGINS, WIDTHS.text, 'flex flex-col gap-11 pt-1')}>
        <Bone className="h-1.5 rounded-full" />
        <Bone className="h-72 rounded-2xl" />
      </Late>
    </>
  );
}

const PARTS: Record<Part, ReactNode> = {
  tabs: <TabBones />,
  search: <SearchBones />,
  'search and pick': <SearchAndPickBones />,
  numbers: <NumberBones />,
  section: <SectionBones />,
  'section with a line': <SectionBones intro={[1, 1]} />,
  row: <RowBones rows={1} />,
  list: <RowBones rows={8} />,
  form: (
    <Panel className="flex flex-col gap-4">
      <Bone className="h-4 w-40" />
      <Bone className="h-11 rounded-xl" />
      <Bone className="h-4 w-4/5" />
      <Bone className="h-11 w-32 rounded-xl" />
    </Panel>
  ),
  file: (
    <Panel>
      <Bone className="h-44 rounded-xl md:h-36" />
    </Panel>
  ),
  homes: <HomeCardBones />,
  lots: <LotCardBones />,
  board: <BoardBones />,
};

function PageBones({ title, intro, width, back, parts }: Looks) {
  const fill = parts.includes('board');
  return (
    // Beside the Inbox list there is nothing to wait for: it has its own.
    <div className="flex split:hidden flex-1 flex-col">
      <PageBar title={title ?? ''} back={back} width={width} />
      <div
        className={cn('flex w-full flex-1 flex-col', fill && '@container/page')}
      >
        <div className={pageColumn(width, fill)}>
          <Loading />
          {back && <BackLink to={back} className={OVER_THE_HEADING} />}
          <div className={UNDER_THE_HEADING}>
            <p className={HEADING}>
              {title ?? (
                <Late as="span" className="block">
                  <WordBone className="w-64" />
                </Late>
              )}
            </p>
            <div className={INTRO}>
              {typeof intro === 'string' ? (
                glued(intro)
              ) : (
                <IntroBones lines={intro} />
              )}
            </div>
          </div>
          <Late className="flex min-h-0 flex-1 flex-col gap-6">
            {parts.map((part, i) => (
              <Fragment key={i}>{PARTS[part]}</Fragment>
            ))}
          </Late>
        </div>
      </div>
    </div>
  );
}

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
  const looks = looksOf(pathname);
  return pathname === '/catch-up' ? (
    <OneBones {...looks} />
  ) : (
    <PageBones {...looks} />
  );
}
