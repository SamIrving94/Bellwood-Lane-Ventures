'use client';

import { askHref, readAsk } from '@/lib/scout-ask';
import { useSearchParams } from 'next/navigation';
import { BackLink } from '../../components/back-link';
import { PageBar } from '../../components/page-bar';
import {
  OVER_THE_HEADING,
  Panel,
  pageColumn,
} from '../../components/page-frame';
import { Bone, Loading } from '../../components/shell/bones';

/** One scouted home on its way: its photo, its price, then what it is worth. */
export function ScoutedHomeLoading() {
  const back = {
    title: 'Scout',
    url: askHref(readAsk(Object.fromEntries(useSearchParams()))),
  };
  return (
    <>
      <PageBar title="" back={back} />
      <div className={pageColumn('normal')}>
        <Loading />
        <BackLink to={back} className={OVER_THE_HEADING} />
        <div className="animate-late">
          <Bone className="my-0.5 h-8 w-72 max-w-full md:my-1.5 md:h-9" />
          <Bone className="mt-3 mb-6 h-5 w-24" />
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8">
            <div className="grid gap-4 md:grid-cols-2 lg:order-last lg:grid-cols-1 lg:self-start">
              <Bone className="h-56 rounded-2xl md:h-60" />
              <div className="hidden space-y-2 md:block">
                <Bone className="h-12 rounded-xl" />
                <Bone className="h-12 w-3/5 rounded-xl" />
              </div>
            </div>
            <div className="flex flex-col gap-8">
              <Panel className="space-y-3">
                <Bone className="h-7 w-32" />
                <Bone className="h-4 w-3/5" />
                <Bone className="mt-5 h-4 w-2/5" />
                <Bone className="h-4 w-1/2" />
              </Panel>
              <Panel className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <Bone className="h-12" />
                  <Bone className="h-12" />
                  <Bone className="h-12" />
                </div>
                <Bone className="h-4" />
                <Bone className="h-16 rounded-xl" />
              </Panel>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
