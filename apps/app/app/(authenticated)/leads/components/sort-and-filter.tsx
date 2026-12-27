'use client';

import {
  type Cell,
  PLACES,
  PLAIN,
  SCORES,
  STEP,
  type ScoutAsk,
  countFor,
  picked,
  valuedWords,
} from '@/lib/scout-ask';
import { useState } from 'react';
import { FilterButton, Pick, PickGroup } from '../../components/picks';
import { PopUp } from '../../components/pop-up';
import { buttonStyle } from '../../components/seller/button-style';

/**
 * Everything the list can be sorted or cut down by, in one place. It used to
 * be sixteen buttons across the top of the page. The button at the foot says
 * how many homes the choice leaves before it is made.
 */

const homes = (n: number) => `${n} ${n === 1 ? 'home' : 'homes'}`;

export function SortAndFilter({
  ask,
  cells,
  onGo,
}: {
  ask: ScoutAsk;
  cells: Cell[];
  onGo: (ask: ScoutAsk) => void;
}) {
  const [open, setOpen] = useState(false);
  const [want, setWant] = useState(ask);
  const set = (part: Partial<ScoutAsk>) =>
    setWant((was) => ({ ...was, ...part, show: STEP }));
  /** How many there would be with this one picked too. */
  const withIt = (part: Partial<ScoutAsk>) =>
    countFor(cells, { ...want, ...part });
  const count = countFor(cells, want);

  return (
    <>
      <FilterButton
        count={picked(ask).length}
        onClick={() => {
          setWant(ask);
          setOpen(true);
        }}
      />
      <PopUp
        open={open}
        onClose={() => setOpen(false)}
        title="Sort and filter"
        footer={
          <>
            <button
              type="button"
              disabled={count === 0}
              onClick={() => {
                setOpen(false);
                onGo(want);
              }}
              className={buttonStyle(true)}
            >
              {count === 0 ? 'No homes like that' : `Show ${homes(count)}`}
            </button>
            {picked(want).length > 0 && (
              <button
                type="button"
                onClick={() => set(PLAIN)}
                className={buttonStyle(false)}
              >
                Clear
              </button>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-6">
          <PickGroup title="Which first?">
            <Pick on={!want.best} onPick={() => set({ best: false })}>
              Newest
            </Pick>
            <Pick on={want.best} onPick={() => set({ best: true })}>
              Best score
            </Pick>
          </PickGroup>
          <PickGroup title="How good?">
            {SCORES.map((s) => (
              <Pick
                key={s.key}
                on={want.score === s.key}
                count={withIt({ score: s.key })}
                onPick={() =>
                  set({ score: want.score === s.key ? null : s.key })
                }
              >
                {s.title}
              </Pick>
            ))}
          </PickGroup>
          <PickGroup title="Where from?">
            {PLACES.map((p) => (
              <Pick
                key={p.key}
                on={want.place === p.key}
                count={withIt({ place: p.key })}
                onPick={() =>
                  set({ place: want.place === p.key ? null : p.key })
                }
              >
                {p.title}
              </Pick>
            ))}
          </PickGroup>
          <PickGroup title="Only these">
            {[true, false].map((valued) => (
              <Pick
                key={String(valued)}
                on={want.valued === valued}
                count={withIt({ valued })}
                onPick={() =>
                  set({ valued: want.valued === valued ? null : valued })
                }
              >
                {valuedWords(valued)}
              </Pick>
            ))}
            <Pick
              on={want.prime}
              count={withIt({ prime: true })}
              onPick={() => set({ prime: !want.prime })}
            >
              Prime and blocks
            </Pick>
          </PickGroup>
        </div>
      </PopUp>
    </>
  );
}
