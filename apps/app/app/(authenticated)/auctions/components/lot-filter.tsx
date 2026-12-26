'use client';

import {
  type AuctionAsk,
  LIMITS,
  LOT_KINDS,
  LOT_ORDERS,
  PLAIN_LOTS,
  limitWords,
  pickedLots,
} from '@/lib/auction-ask';
import Link from 'next/link';
import { useState } from 'react';
import { TextField } from '../../components/form';
import { FilterButton, Pick, PickGroup } from '../../components/picks';
import { PopUp } from '../../components/pop-up';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../components/seller/button-style';

/** Everything the lots can be sorted or cut down by, in one place. */
export function LotFilter({
  ask,
  hasAreas,
  countFor,
  onGo,
}: {
  ask: AuctionAsk;
  /** Whether the scout has been told where we buy. */
  hasAreas: boolean;
  countFor: (ask: AuctionAsk) => number;
  onGo: (ask: AuctionAsk) => void;
}) {
  const [open, setOpen] = useState(false);
  const [want, setWant] = useState(ask);
  const set = (part: Partial<AuctionAsk>) =>
    setWant((was) => ({ ...was, ...part }));
  const withIt = (part: Partial<AuctionAsk>) => countFor({ ...want, ...part });
  const count = countFor(want);
  const soon = want.list === 'soon';
  const show = () => {
    setOpen(false);
    onGo(want);
  };

  return (
    <>
      <FilterButton
        count={pickedLots(ask).length}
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
              onClick={show}
              className={buttonStyle(true)}
            >
              {count === 0
                ? 'No lots like that'
                : `Show ${count} ${count === 1 ? 'lot' : 'lots'}`}
            </button>
            {pickedLots(want).length > 0 && (
              <button
                type="button"
                onClick={() => set(PLAIN_LOTS)}
                className={buttonStyle(false)}
              >
                Clear
              </button>
            )}
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (count > 0) {
              show();
            }
          }}
          className="flex flex-col gap-6"
        >
          {!soon && (
            <PickGroup title="Which first?">
              {LOT_ORDERS.map((o) => (
                <Pick
                  key={o.key}
                  on={want.order === o.key}
                  onPick={() => set({ order: o.key })}
                >
                  {o.title}
                </Pick>
              ))}
            </PickGroup>
          )}
          <PickGroup title="Where?">
            {hasAreas ? (
              <Pick
                on={want.mine}
                count={withIt({ mine: true })}
                onPick={() => set({ mine: !want.mine })}
              >
                My areas
              </Pick>
            ) : (
              <Link href="/settings/scouting" className={QUIET_BUTTON}>
                Tell us where you buy
              </Link>
            )}
            <TextField
              label="Postcode starts with"
              value={want.at}
              onChange={(e) =>
                set({ at: e.target.value.toUpperCase().slice(0, 8) })
              }
              autoCapitalize="characters"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={8}
              className="w-full"
            />
          </PickGroup>
          <PickGroup title="What kind?">
            {LOT_KINDS.map((k) => (
              <Pick
                key={k.key}
                on={want.kind === k.key}
                count={withIt({ kind: k.key })}
                onPick={() => set({ kind: want.kind === k.key ? null : k.key })}
              >
                {k.title}
              </Pick>
            ))}
          </PickGroup>
          <PickGroup title="Up to how much?">
            {LIMITS.map((l) => (
              <Pick
                key={l}
                on={want.upTo === l}
                count={withIt({ upTo: l })}
                onPick={() => set({ upTo: want.upTo === l ? null : l })}
              >
                {limitWords(l)}
              </Pick>
            ))}
          </PickGroup>
        </form>
      </PopUp>
    </>
  );
}
