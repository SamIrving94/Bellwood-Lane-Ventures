'use client';

import type { OutcomeInput, UndoToken } from '@/lib/seller-outcome';
import { phoneStore } from '../phone-store';

/**
 * What was tapped about a seller, until the server has it.
 *
 * It is written down on the phone before it is sent, so a call made in a car
 * park with no signal is not lost, and neither is one that was on its way
 * when the phone closed the app (26 Dec 2026: "No answer" was gone, and the
 * seller was back on the list as if nobody had rung). Each has a key, so one
 * that did arrive without us hearing is not saved twice (applyOutcome).
 */

export type KeptTap = {
  key: string;
  dealId: string;
  /** "Hazel". */
  first: string | null;
  input: OutcomeInput;
  /** By this phone's own clock, which may be wrong: only its age is sent. */
  at: number;
  /** It went out before, and no answer came back. */
  sent: boolean;
  /** Not on its way just now. */
  waiting: boolean;
  /** It is the date that goes with this move: one Undo takes both back. */
  move?: UndoToken;
};

const store = phoneStore<KeptTap>('kept.taps', (tap) => ({
  ...tap,
  sent: true,
  waiting: true,
}));

export const watchTaps = store.watch;

/** Oldest first, which is the order they have to be saved in. */
export const keptTaps = (): KeptTap[] =>
  store
    .paths()
    .flatMap((key) => store.get(key) ?? [])
    .sort((a, b) => a.at - b.at);

/** How many are on this phone and nowhere else. */
export const howManyWait = (): number =>
  keptTaps().filter((t) => t.waiting).length;

export const isKept = (key: string): boolean => store.get(key) !== undefined;

export const keepTap = (tap: KeptTap): void => store.set(tap.key, tap);

export const dropTap = (key: string): void => store.set(key, null);

export const newKey = (now = Date.now()): string =>
  `${now.toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/**
 * The date and the move it belongs to, as one thing to take back. Undo used
 * to clear the date and leave the card at Viewing.
 */
export const bothBack = (
  move: UndoToken | undefined,
  date: UndoToken
): UndoToken =>
  move
    ? {
        ...date,
        before: { ...move.before, offerPence: date.before.offerPence },
        logIds: [...move.logIds, ...date.logIds],
        todoIds: [...move.todoIds, ...date.todoIds],
      }
    : date;
