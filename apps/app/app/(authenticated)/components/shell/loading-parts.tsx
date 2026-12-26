'use client';

import { homeAt } from '@/lib/scout-ask';
import { sellerAt } from '@/lib/seller-people';
import { cn } from '@repo/design-system/lib/utils';
import { usePathname } from 'next/navigation';
import type { ComponentType } from 'react';
import { CardBones } from '../../leads/components/card-bones';
import { ScoutedHomeLoading } from '../../leads/components/home-loading';
import { BoardBones } from '../../pipeline/components/board-bones';
import { BackLink } from '../back-link';
import { PageBar } from '../page-bar';
import {
  HEADING,
  OVER_THE_HEADING,
  Panel,
  UNDER_THE_HEADING,
  pageColumn,
} from '../page-frame';
import { HOME_GRID, MARGINS } from '../page-widths';
import { PersonLoading } from '../person/person-loading';
import { Bone, LineBones, Loading, RowBones } from './bones';
import { type Looks, type Shape, looksOf } from './page-shapes';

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
        <div className={cn(HOME_GRID, 'animate-late')}>
          <div className="flex flex-col gap-6">
            <div>
              <Bone className="my-1.5 h-4 w-40" />
              <Bone className="my-0.5 h-8 w-64 max-w-full md:my-1.5 md:h-9" />
            </div>
            <Bone className="h-14 rounded-full" />
            <div>
              <Bone className="mb-3 h-5 w-36" />
              <LineBones />
            </div>
          </div>
          <div className="@4xl:block hidden @4xl:pt-[2.375rem]">
            <Bone className="mb-3 h-5 w-28" />
            <LineBones rows={3} pictures={false} />
          </div>
        </div>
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
      <div className={cn(MARGINS, 'max-w-[47rem] animate-late pt-1')}>
        <Bone className="h-1.5 rounded-full" />
        <Bone className="mt-6 h-72 rounded-2xl" />
      </div>
    </>
  );
}

const TabBones = () => (
  <>
    <div className="-mt-2 flex h-11 items-center gap-6 border-b px-1">
      <Bone className="h-4 w-16" />
      <Bone className="h-4 w-20" />
      <Bone className="h-4 w-14" />
    </div>
    <RowBones rows={5} />
  </>
);

const NumberBones = () => (
  <>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
      <Bone className="h-24 rounded-2xl" />
      <Bone className="h-24 rounded-2xl" />
      <Bone className="hidden h-24 rounded-2xl md:block" />
    </div>
    <RowBones rows={4} />
  </>
);

const FormBones = () => (
  <Panel className="flex flex-col gap-4">
    <Bone className="h-4 w-40" />
    <Bone className="h-11 rounded-xl" />
    <Bone className="h-4 w-4/5" />
    <Bone className="h-11 w-32 rounded-xl" />
  </Panel>
);

const SHAPES: Record<Exclude<Shape, 'one'>, ComponentType> = {
  list: () => <RowBones rows={8} />,
  tabs: TabBones,
  numbers: NumberBones,
  form: FormBones,
  cards: CardBones,
  board: BoardBones,
};

function PageBones({
  title,
  width,
  back,
  shape,
}: Looks & { shape: keyof typeof SHAPES }) {
  const Inside = SHAPES[shape];
  const fill = shape === 'board';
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
            {title ? (
              <p className={HEADING}>{title}</p>
            ) : (
              <Bone className="my-0.5 h-8 w-64 max-w-full animate-late md:my-1.5 md:h-9" />
            )}
            <Bone className="mt-3 mb-1 h-4 w-80 max-w-[85%] animate-late" />
          </div>
          <div className="flex min-h-0 flex-1 animate-late flex-col gap-6">
            <Inside />
          </div>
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
  const { shape, ...looks } = looksOf(pathname);
  return shape === 'one' ? (
    <OneBones {...looks} shape={shape} />
  ) : (
    <PageBones {...looks} shape={shape} />
  );
}
