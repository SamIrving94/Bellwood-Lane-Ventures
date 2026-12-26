'use client';

import { setUnsoldLotStatus } from '@/app/actions/auctions/unsold-triage';
import {
  type AuctionAsk,
  LOT_LISTS,
  type LotList,
  type LotStatus,
  PLAIN_LOTS,
  fitsAsk,
  inOrder,
  lotHref,
  pickedLots,
  readLotAsk,
} from '@/lib/auction-ask';
import type { LotCard as Lot } from '@/lib/auction-cards';
import { cn } from '@repo/design-system/lib/utils';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { decider, focusCard, useMoved } from '../../components/decide';
import { glide } from '../../components/glide';
import { Panel } from '../../components/page-frame';
import { PickedRow } from '../../components/picks';
import { buttonStyle } from '../../components/seller/button-style';
import { Tabs } from '../../components/tabs';
import { LotCard } from './lot-card';
import { LotFilter } from './lot-filter';

/**
 * The lots nobody bought, and the ones still to come. All of them are here
 * already, so a tab or a filter answers at once and nothing has to load.
 */

const decide = decider<LotStatus>(setUnsoldLotStatus, {
  contacted: 'Marked as contacted.',
  passed: 'Passed.',
  new: 'Back on the list.',
});

/** Enough for a good look, and light enough for a phone. */
const STEP = 24;

/** What was asked for, kept in the page's address without loading it again. */
function useAsk(start: LotList) {
  const params = useSearchParams();
  const [ask, setAsk] = useState(() => readLotAsk(params, start));
  const [read, setRead] = useState(params);
  if (read !== params) {
    // Somebody came here by a link, or by Back.
    setRead(params);
    setAsk(readLotAsk(params, start));
  }
  return {
    ask,
    go: (to: AuctionAsk) => {
      setAsk(to);
      window.history.replaceState(null, '', lotHref(to));
    },
  };
}

/** The lots of one sale day together, or all of them under no heading. */
function byDay(lots: Lot[]) {
  const days: { title: string | null; lots: Lot[] }[] = [];
  for (const lot of lots) {
    const last = days.at(-1);
    if (last && last.title === lot.day) {
      last.lots.push(lot);
    } else {
      days.push({ title: lot.day, lots: [lot] });
    }
  }
  return days;
}

export function Auctions({
  lots,
  hasAreas,
}: { lots: Lot[]; hasAreas: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const { at, put, onSaved } = useMoved<LotStatus>(lots);
  const now = lots.map((l) => {
    const status = at(l);
    return status === l.status ? l : { ...l, status };
  });
  const countFor = (a: AuctionAsk) => now.filter((l) => fitsAsk(l, a)).length;
  const { ask, go } = useAsk(
    now.some((l) => l.worth && l.status === 'new') ? 'worth' : 'unsold'
  );
  const [shown, setShown] = useState(STEP);
  const show = (to: AuctionAsk) => {
    go(to);
    setShown(STEP);
  };

  const here = inOrder(
    now.filter((l) => fitsAsk(l, ask)),
    ask
  );
  const more = here.length - shown;

  const onDecide = (lot: Lot, to: LotStatus, byKey: boolean) => {
    const index = here.indexOf(lot);
    let first = true;
    decide(
      lot,
      to,
      (where) => {
        glide(root.current, () => put(lot.id, where));
        if (first && byKey) {
          focusCard(root.current, index);
        }
        first = false;
      },
      () => onSaved(lot.id)
    );
  };

  return (
    <>
      <div className="-mt-2 flex items-end gap-1 border-b">
        <Tabs
          label="Auction lots"
          tabs={LOT_LISTS.map((l) => ({
            key: l.key,
            title: l.title,
            href: lotHref({ ...ask, list: l.key }),
            count: countFor({ ...ask, ...PLAIN_LOTS, list: l.key }),
          }))}
          now={ask.list}
          onGo={(t) => show({ ...ask, list: t.key as LotList })}
          className="min-w-0 flex-1 md:gap-6"
        />
        {lots.length > 0 && (
          <LotFilter
            ask={ask}
            hasAreas={hasAreas}
            countFor={countFor}
            onGo={show}
          />
        )}
      </div>
      <PickedRow
        picked={pickedLots(ask).map((p) => ({
          title: p.title,
          onOff: () => show(p.off),
        }))}
      />
      <div
        ref={root}
        className="relative flex flex-col gap-7 [overflow-anchor:none]"
      >
        {byDay(here.slice(0, shown)).map((day) => (
          <section
            key={day.title ?? 'all'}
            className="@container flex flex-col gap-3"
          >
            {day.title && (
              <h2 className="font-semibold text-base">{day.title}</h2>
            )}
            <ul className="grid @min-[46rem]:grid-cols-2 @min-[46rem]:gap-4 gap-3">
              {day.lots.map((lot) => (
                <LotCard
                  key={lot.id}
                  lot={lot}
                  at={lot.status}
                  onDecide={(to, byKey) => onDecide(lot, to, byKey)}
                />
              ))}
            </ul>
          </section>
        ))}
        {here.length === 0 && (
          <Nothing ask={ask} any={lots.length > 0} onGo={show} />
        )}
        {more > 0 && (
          <button
            type="button"
            onClick={() => setShown(shown + STEP)}
            className={cn(buttonStyle(false), 'w-full')}
          >
            Show {Math.min(more, STEP)} more
          </button>
        )}
      </div>
    </>
  );
}

const EMPTY: Record<LotList, { title: string; hint: string }> = {
  worth: {
    title: 'Nothing worth a call today.',
    hint: 'The list is read again every morning.',
  },
  unsold: {
    title: 'No unsold lots left to look at.',
    hint: 'The list is read again every morning.',
  },
  soon: {
    title: 'Nothing coming up.',
    hint: 'New sales are looked for every Monday.',
  },
  contacted: {
    title: 'You have not contacted any.',
    hint: 'Tap Contacted once you have rung about one, and it is kept here.',
  },
  passed: {
    title: 'You have not passed on any.',
    hint: 'A lot you pass on comes here, in case you change your mind.',
  },
};

function Nothing({
  ask,
  any,
  onGo,
}: {
  ask: AuctionAsk;
  /** There are lots, in one list or another. */
  any: boolean;
  onGo: (ask: AuctionAsk) => void;
}) {
  const filtered = pickedLots({ ...ask, order: 'best' }).length > 0;
  const { title, hint } = filtered
    ? { title: 'No lots like that here.', hint: null }
    : EMPTY[ask.list];
  return (
    <Panel className="flex animate-appear flex-col items-center gap-1 px-5 py-9 text-center">
      <p className="font-semibold text-lg">{title}</p>
      {hint && (
        <p className="max-w-md text-base text-muted-foreground">{hint}</p>
      )}
      {(filtered || (any && ask.list !== 'unsold')) && (
        <div className="mt-4 flex">
          <button
            type="button"
            onClick={() =>
              onGo(
                filtered
                  ? { ...ask, ...PLAIN_LOTS }
                  : { ...ask, list: 'unsold' }
              )
            }
            className={cn(buttonStyle(false), 'px-5')}
          >
            {filtered ? 'Show them all' : 'See all unsold'}
          </button>
        </div>
      )}
    </Panel>
  );
}
