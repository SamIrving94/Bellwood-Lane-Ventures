'use client';

import type { TriageStatus } from '@/app/actions/leads/triage';
import {
  PLAIN,
  SCOUT_LISTS,
  STEP,
  type ScoutAsk,
  type ScoutStatus,
  askHref,
  countFor,
  homeHref,
  picked,
} from '@/lib/scout-ask';
import type { ScoutCard, ScoutPage } from '@/lib/scout-queries';
import { cn } from '@repo/design-system/lib/utils';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useRef, useState, useTransition } from 'react';
import { glide } from '../../components/glide';
import { Panel } from '../../components/page-frame';
import { buttonStyle } from '../../components/seller/button-style';
import { Tabs } from '../../components/tabs';
import { decide } from './decide';
import { HomeCard } from './home-card';
import { PickedRow, SortAndFilter } from './sort-and-filter';

/**
 * The homes the scout found, and what we are doing about each. Say what you
 * think of one and it leaves; the rest close up behind it.
 */

/** The cards of one day together, or all of them under no heading. */
function byDay(cards: ScoutCard[], best: boolean) {
  if (best) {
    return [{ key: 'all', title: null, cards }];
  }
  const days: { key: string; title: string | null; cards: ScoutCard[] }[] = [];
  for (const card of cards) {
    const last = days.at(-1);
    if (last?.key === card.day.key) {
      last.cards.push(card);
    } else {
      days.push({ key: card.day.key, title: card.day.title, cards: [card] });
    }
  }
  return days;
}

/** The status a list shows. Null: all of them. */
const statusOf = (ask: ScoutAsk) =>
  SCOUT_LISTS.find((l) => l.key === ask.list)?.status ?? null;

/** Where each card was put, until the database says the same. */
function useMoved(cards: ScoutCard[]) {
  const [moved, setMoved] = useState<ReadonlyMap<string, ScoutStatus>>(
    () => new Map()
  );
  const saved = useRef(new Set<string>());
  const [list, setList] = useState(cards);
  if (list !== cards) {
    setList(cards);
    const left = new Map(moved);
    for (const id of saved.current) {
      left.delete(id);
    }
    saved.current.clear();
    setMoved(left);
  }
  return {
    at: (card: ScoutCard) => moved.get(card.id) ?? card.status,
    put: (id: string, to: ScoutStatus | null) => {
      saved.current.delete(id);
      setMoved((was) => {
        const next = new Map(was);
        if (to) {
          next.set(id, to);
        } else {
          next.delete(id);
        }
        return next;
      });
    },
    onSaved: (id: string) => {
      saved.current.add(id);
    },
  };
}

/** A keyboard goes on from where the last card was, not back to the top. */
function focusCard(root: HTMLElement | null, index: number) {
  const links = root?.querySelectorAll<HTMLElement>('li[data-card] > a');
  links?.[Math.min(index, links.length - 1)]?.focus();
}

export function Scout({
  ask,
  page,
  neverRan,
}: {
  ask: ScoutAsk;
  page: ScoutPage;
  /** Nothing has ever been found: say how it starts. */
  neverRan: boolean;
}) {
  const { cards, cells, total } = page;
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const { at, put, onSaved } = useMoved(cards);
  // The page stays as it is, a little faded, until the next one is here.
  const [waiting, startWaiting] = useTransition();
  const [going, setGoing] = useState<ScoutAsk | null>(null);
  const now = (waiting && going) || ask;
  const go = (to: ScoutAsk) => {
    setGoing(to);
    startWaiting(() => router.replace(askHref(to), { scroll: false }));
  };

  const status = statusOf(ask);
  const here = cards.filter((c) => status === null || at(c) === status);
  /** How many a tap has moved into or out of a list the server still counts. */
  const shift = (to: ScoutStatus) =>
    cards.reduce(
      (n, c) => n + Number(at(c) === to) - Number(c.status === to),
      0
    );
  const tabs = SCOUT_LISTS.map((l) => ({
    key: l.key,
    title: l.title,
    href: askHref({ ...ask, list: l.key, show: STEP }),
    count:
      l.status === null
        ? undefined
        : countFor(cells, { ...ask, ...PLAIN, list: l.key }) + shift(l.status),
  }));
  const more = total - cards.length;

  const onDecide = (card: ScoutCard, to: TriageStatus, byKey: boolean) => {
    const index = here.indexOf(card);
    let first = true;
    decide(
      { id: card.id, status: at(card) },
      to,
      (where) => {
        glide(root.current, () => put(card.id, where));
        if (first && byKey && status !== null) {
          focusCard(root.current, index);
        }
        first = false;
      },
      () => onSaved(card.id)
    );
  };

  let shown = 0;
  return (
    <>
      <div
        className="-mt-2 flex items-end gap-1 border-b"
        data-tour="leads-filters"
      >
        <Tabs
          label="Scouted homes"
          tabs={tabs}
          now={now.list}
          onGo={(t) =>
            go({ ...ask, list: t.key as ScoutAsk['list'], show: STEP })
          }
          className="min-w-0 flex-1 md:gap-6"
        />
        {cells.length > 0 && (
          <SortAndFilter ask={ask} cells={cells} onGo={go} />
        )}
      </div>
      <PickedRow ask={now} onGo={go} />
      <div
        ref={root}
        aria-busy={waiting || undefined}
        className={cn(
          'relative flex flex-col gap-7 transition-opacity duration-200 [overflow-anchor:none]',
          waiting && 'pointer-events-none opacity-50 delay-150'
        )}
      >
        {byDay(here, ask.best).map((day) => (
          <section key={day.key} className="@container flex flex-col gap-3">
            {day.title && (
              <h2 data-card={day.key} className="font-semibold text-base">
                {day.title}
              </h2>
            )}
            <ul className="grid @min-[46rem]:grid-cols-2 @min-[46rem]:gap-4 gap-3">
              {day.cards.map((card) => {
                shown += 1;
                return (
                  <HomeCard
                    key={card.id}
                    card={card}
                    href={homeHref(card.id, ask)}
                    at={at(card)}
                    tagged={status === null}
                    showDay={ask.best}
                    tour={shown === 1}
                    onDecide={(to, byKey) => onDecide(card, to, byKey)}
                    onGone={() =>
                      glide(root.current, () => {
                        put(card.id, 'converted');
                        onSaved(card.id);
                      })
                    }
                  />
                );
              })}
            </ul>
          </section>
        ))}
        {here.length === 0 && more <= 0 && (
          <Nothing ask={ask} neverRan={neverRan} onGo={go} />
        )}
        {more > 0 && (
          <button
            type="button"
            disabled={waiting}
            onClick={() => go({ ...ask, show: ask.show + STEP })}
            className={cn(buttonStyle(false), 'w-full')}
          >
            Show {Math.min(more, STEP)} more
          </button>
        )}
      </div>
    </>
  );
}

const EMPTY: Record<ScoutAsk['list'], { title: string; hint: ReactNode }> = {
  new: {
    title: 'You have looked at every new home.',
    hint: 'The scout only goes looking when you ask it to.',
  },
  shortlist: {
    title: 'Nothing on your shortlist.',
    hint: 'Tap Shortlist on a home worth chasing, and it is kept here.',
  },
  watching: {
    title: 'You are not watching any.',
    hint: 'Tap Watch on a home that is not ready yet, and it is kept here.',
  },
  passed: {
    title: 'You have not passed on any.',
    hint: 'A home you pass on comes here, in case you change your mind.',
  },
  all: { title: 'No homes yet.', hint: null },
};

const START = {
  title: 'No homes yet.',
  hint: 'The scout looks through homes for sale, probate notices and public registers in your areas. It starts when you ask it to.',
};

function Nothing({
  ask,
  neverRan,
  onGo,
}: {
  ask: ScoutAsk;
  neverRan: boolean;
  onGo: (ask: ScoutAsk) => void;
}) {
  const filtered = picked({ ...ask, best: false }).length > 0;
  const { title, hint } = filtered
    ? { title: 'No homes like that here.', hint: null }
    : neverRan
      ? START
      : EMPTY[ask.list];
  const look = neverRan || ask.list === 'new' || ask.list === 'all';
  return (
    <Panel className="flex animate-appear flex-col items-center gap-1 px-5 py-9 text-center">
      <p className="font-semibold text-lg">{title}</p>
      {hint && (
        <p className="max-w-md text-base text-muted-foreground">{hint}</p>
      )}
      <div className="mt-4 flex">
        {filtered ? (
          <button
            type="button"
            onClick={() => onGo({ ...ask, ...PLAIN, show: STEP })}
            className={cn(buttonStyle(false), 'px-5')}
          >
            Show them all
          </button>
        ) : look ? (
          <Link
            href="/settings/scouting"
            className={cn(buttonStyle(true), 'px-5')}
          >
            Look for new homes
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onGo({ ...ask, list: 'new', show: STEP })}
            className={cn(buttonStyle(false), 'px-5')}
          >
            See the new ones
          </button>
        )}
      </div>
    </Panel>
  );
}
