'use client';

import type { SellerTab } from '@/lib/seller-people';
import { cn } from '@repo/design-system/lib/utils';
import { Panel } from '../page-frame';
import { Bone, Loading } from '../shell/bones';
import { Late } from '../shell/late';
import { FULL_HEIGHT } from '../thread/full-height';
import { KNOWN, KNOWN_GRID, SAID } from './halves';
import { PersonBar } from './person-bar';
import { recall } from './remember';

/**
 * A person's page on its way. Tapped from a list, it already says who they
 * are, and moving between their two tabs leaves the bar where it is.
 */

const BUBBLES = [
  'h-12 w-3/5',
  'ml-auto h-20 w-2/3',
  'h-10 w-2/5',
  'ml-auto h-14 w-1/2',
  'h-24 w-2/3',
];

export function MessageBones() {
  return (
    <>
      <Late className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-end gap-5 overflow-hidden px-4 pb-6 md:px-6">
        {BUBBLES.map((shape) => (
          <Bone
            key={shape}
            className={cn('shrink-0 rounded-[1.25rem]', shape)}
          />
        ))}
      </Late>
      <div className="mx-auto w-full max-w-2xl px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
        <div className="h-[6.75rem] rounded-[1.375rem] border border-input bg-card" />
      </div>
    </>
  );
}

const ROWS = ['w-2/5', 'w-1/2', 'w-3/5', 'w-1/3'];

function DetailBones() {
  return (
    <div className="both:flex">
      <div className={KNOWN}>
        <Late className={KNOWN_GRID}>
          <Panel className="h-fit space-y-4">
            <Bone className="h-5 w-3/5" />
            <Bone className="h-12 w-full rounded-xl" />
          </Panel>
          <Panel className="h-fit space-y-6">
            {ROWS.map((width) => (
              <span key={width} className="block space-y-2">
                <Bone className="h-3.5 w-20" />
                <Bone className={cn('h-4', width)} />
              </span>
            ))}
          </Panel>
        </Late>
      </div>
      <div className={SAID}>
        <MessageBones />
      </div>
    </div>
  );
}

export function PersonLoading({
  dealId = null,
  tab = 'messages',
}: {
  /** Null for somebody with no card. */
  dealId?: string | null;
  tab?: SellerTab;
}) {
  const known = dealId ? recall(dealId) : null;
  return (
    <div className={cn('@container/seller flex min-h-0 flex-col', FULL_HEIGHT)}>
      <Loading />
      <PersonBar
        dealId={dealId}
        tab={tab}
        name={known?.name ?? null}
        under={known?.under}
        action={
          <Late>
            <Bone className="h-12 w-24 rounded-xl" />
          </Late>
        }
      />
      {tab === 'messages' ? <MessageBones /> : <DetailBones />}
    </div>
  );
}
