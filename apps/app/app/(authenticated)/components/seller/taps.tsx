'use client';

import {
  type OutcomeResult,
  recordOutcome,
  undoLastOutcome,
} from '@/app/actions/deals/outcome';
import { leavesTheList } from '@/lib/needs-you';
import type { OutcomeInput, UndoToken } from '@/lib/seller-outcome';
import type { SellerPerson } from '@/lib/seller-people';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react';
import { thenLookAgain } from '../look-again';
import { tell, tryingAgain } from '../notice';
import { type NotSaved, attempt, sayNotSaved } from '../saving';
import { thisDevice } from '../this-device';
import {
  type KeptTap,
  bothBack,
  dropTap,
  howManyWait,
  isKept,
  keepTap,
  keptTaps,
  newKey,
} from './kept-taps';
import { useNeeds } from './needs-context';

/**
 * One tap on a seller, from the finger to the database.
 *
 * The list and the number move at once (needs-context.tsx). Then it is saved,
 * what happens next is said, and Undo is offered. When the server says no,
 * they come back with "Try again". When there is no answer at all, the tap
 * stays on the phone (kept-taps.ts), they stay off the list, and it is sent
 * again as soon as there is a signal.
 */

/** With no answer the first time, how often to try again. */
const TRY_EVERY_MS = 30_000;

export type TapSeller = Pick<
  SellerPerson,
  'dealId' | 'first' | 'waiting' | 'tries' | 'laterToday' | 'job'
>;

type Tap = (
  seller: TapSeller,
  input: OutcomeInput,
  /** The move this date goes with. */
  move?: UndoToken
) => void;

const TapsContext = createContext<Tap>(() => undefined);

type Heard = (tap: KeptTap, answer: OutcomeResult) => void;

/** They pressed Undo while it was on its way, and it got there. */
async function takeBack(answer: OutcomeResult) {
  if (!answer.ok) {
    return;
  }
  const token = answer.undo;
  const r = token && (await attempt(() => undoLastOutcome(token)));
  if (!r?.ok) {
    tell('That was saved before you took it back.', { as: 'bad' });
  }
}

/**
 * Sends everything that is kept, one at a time and the oldest first. Stops
 * at the first with no answer: what comes after it has to wait its turn.
 */
async function sendEach(heard: Heard): Promise<NotSaved | null> {
  for (let tap = keptTaps()[0]; tap; tap = keptTaps()[0]) {
    const { key, dealId, input, at, sent } = tap;
    const agoMs = Math.max(0, Date.now() - at);
    const answer = await attempt(() =>
      recordOutcome(dealId, input, { key, agoMs, again: sent })
    );
    if (!answer.ok && 'lost' in answer && answer.lost) {
      for (const kept of keptTaps()) {
        keepTap({
          ...kept,
          waiting: true,
          sent: kept.sent || kept.key === key,
        });
      }
      return answer;
    }
    if (isKept(key)) {
      dropTap(key);
      heard(tap, answer);
    } else {
      await takeBack(answer);
    }
  }
  return null;
}

let running: Promise<NotSaved | null> | null = null;

/** One round at a time. A tap made during it goes along with it. */
function sendAll(heard: Heard): Promise<NotSaved | null> {
  running ??= sendEach(heard).finally(() => {
    running = null;
  });
  return running;
}

/** Takes "It is kept" down again, by the tap it was about. */
const saidKept = new Map<string, () => void>();

const keptWords = () =>
  navigator.onLine
    ? `Kept did not answer. It is safe on this ${thisDevice()}, and we try again.`
    : `No signal. It is kept on this ${thisDevice()}, and saved when there is one.`;

export function TapsProvider({ children }: { children: ReactNode }) {
  const { start, saved, putBack } = useNeeds();

  const undo = useCallback(
    async (dealId: string, token: UndoToken) => {
      const r = await attempt(() => undoLastOutcome(token));
      if (r.ok) {
        putBack(dealId);
        tell('Put back as it was.');
      } else {
        sayNotSaved(r, () => undo(dealId, token), dealId);
      }
    },
    [putBack]
  );

  /** What became of one, once the server has answered. */
  const say = useCallback(
    (tap: KeptTap, answer: OutcomeResult, again: () => void) => {
      if (!answer.ok) {
        putBack(tap.dealId);
        const who = tap.waiting ? `${tap.first ?? 'A seller'}: ` : '';
        saidKept.get(tap.key)?.();
        const error = `${who}${answer.error}`;
        sayNotSaved({ ok: false, error }, again, tap.dealId);
        return;
      }
      const token = answer.undo && bothBack(tap.move, answer.undo);
      tell(answer.said, {
        action: token
          ? {
              label: 'Undo',
              onClick: thenLookAgain(() => undo(tap.dealId, token)),
            }
          : undefined,
      });
    },
    [putBack, undo]
  );

  const send = useCallback(
    async (own?: KeptTap) => {
      const late: { tap: KeptTap; answer: OutcomeResult }[] = [];
      const again = (tap: KeptTap) => () => {
        const next = { ...tap, key: newKey(), sent: false, waiting: false };
        keepTap(next);
        start(tap.dealId, 'leaving');
        send(next);
      };
      const lost = await sendAll((tap, answer) => {
        if (answer.ok) {
          saved(tap.dealId);
        }
        if (tap.waiting) {
          late.push({ tap, answer });
        } else {
          say(tap, answer, again(tap));
        }
      });
      const landed = late.filter((l) => l.answer.ok).length;
      for (const l of late) {
        if (!l.answer.ok || landed === 1) {
          say(l.tap, l.answer, again(l.tap));
        }
      }
      if (landed > 1) {
        tell(`${landed} results saved.`);
      }
      if (!(lost && own && isKept(own.key))) {
        return;
      }
      start(own.dealId, 'leaving');
      if (lost.stale) {
        sayNotSaved(lost);
        return;
      }
      saidKept.set(
        own.key,
        tell(keptWords(), {
          action: {
            label: 'Undo',
            onClick: () => {
              dropTap(own.key);
              putBack(own.dealId);
            },
          },
        })
      );
    },
    [putBack, saved, say, start]
  );

  // What is still here from before is off the list, and goes as soon as it can.
  useEffect(() => {
    for (const tap of keptTaps()) {
      start(tap.dealId, 'leaving');
    }
    const go = () => {
      if (
        navigator.onLine &&
        document.visibilityState === 'visible' &&
        howManyWait() > 0
      ) {
        send();
      }
    };
    go();
    const timer = setInterval(go, TRY_EVERY_MS);
    window.addEventListener('online', go);
    document.addEventListener('visibilitychange', go);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', go);
      document.removeEventListener('visibilitychange', go);
    };
  }, [send, start]);

  const tap = useCallback<Tap>(
    ({ dealId, first, ...facts }, input, move) => {
      const own: KeptTap = {
        key: newKey(),
        dealId,
        first,
        input,
        at: Date.now(),
        sent: false,
        waiting: false,
        move,
      };
      keepTap(own);
      tryingAgain(dealId);
      start(dealId, leavesTheList(input, facts) ? 'leaving' : 'busy');
      send(own);
    },
    [send, start]
  );

  return <TapsContext.Provider value={tap}>{children}</TapsContext.Provider>;
}

export function useSellerTap(seller: TapSeller) {
  const { going } = useNeeds();
  const send = useContext(TapsContext);
  return {
    isPending: going.has(seller.dealId),
    tap: useMemo(
      () => (input: OutcomeInput, move?: UndoToken) =>
        send(seller, input, move),
      [seller, send]
    ),
  };
}
