'use client';

import { saidBy } from '@/lib/say';
import { unstable_isUnrecognizedActionError } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { lookAgain, thenLookAgain, thisVisit } from './look-again';
import { tell, tryingAgain } from './notice';
import { freshPass } from './pass';

/**
 * A save that never got an answer: no internet, a server that fell over, or a
 * phone still holding yesterday's version of the app after an update. Each
 * one is said in words, with the one thing to do about it.
 */

export type NotSaved = {
  ok: false;
  error: string;
  stale?: boolean;
  /** No answer ever came back, so nobody has said no to it. */
  lost?: boolean;
};

/** What to call it, for a thing that is not "saved" but, say, sent. */
export type LostWords = { offline: string; lost: string };

const NOT_SAVED: LostWords = {
  offline: 'No internet, so that was not saved.',
  lost: 'That did not save.',
};

const wentWrong = (err: unknown, words = NOT_SAVED): NotSaved => {
  if (unstable_isUnrecognizedActionError(err)) {
    return {
      ok: false,
      error: 'Kept has been updated since you opened it.',
      stale: true,
      lost: true,
    };
  }
  const said = saidBy(err);
  if (said) {
    return { ok: false, error: said };
  }
  return {
    ok: false,
    error: navigator.onLine ? words.lost : words.offline,
    lost: true,
  };
};

/** On a quick line a save can land just before the next page comes up. */
const A_MOMENT_MS = 400;

/**
 * Sends a save, with a sign-in that is still good. By the time it lands they
 * can be on another page, or back on this one: read before the save, and Next
 * does not read it again for one that was left behind. So it is asked to.
 */
async function send<T>(save: () => Promise<T>): Promise<T> {
  const from = thisVisit();
  await freshPass();
  const answer = await save();
  const lookIfMoved = () => {
    const moved = thisVisit() !== from;
    if (moved) {
      lookAgain();
    }
    return moved;
  };
  if (!lookIfMoved()) {
    setTimeout(lookIfMoved, A_MOMENT_MS);
  }
  return answer;
}

/** Runs a save. What goes wrong on the way comes back, it is never thrown. */
export const attempt = <T extends { ok: boolean }>(
  save: () => Promise<T>,
  words?: LostWords
): Promise<T | NotSaved> => send(save).catch((err) => wentWrong(err, words));

/** `about`: what to pass to `tryingAgain` when they have another go at it. */
export function sayNotSaved(
  { error, stale }: NotSaved,
  again?: () => void,
  about?: unknown
) {
  tell(error, {
    as: 'bad',
    about,
    action: stale
      ? { label: 'Reload', onClick: () => window.location.reload() }
      : again && { label: 'Try again', onClick: thenLookAgain(again) },
  });
}

const refused = (answer: unknown): answer is NotSaved =>
  typeof answer === 'object' &&
  answer !== null &&
  (answer as { ok?: unknown }).ok === false;

/** What an action answers when it worked. */
export type Good<T> = Exclude<T, { ok: false }>;

/**
 * Runs any save and says what became of it. An action can answer "no" as
 * `{ ok: false, error }` or by throwing; both come back the same way.
 */
export async function tried<T>(
  work: () => Promise<T>
): Promise<{ ok: true; answer: Good<T> } | NotSaved> {
  const answer = await send(work).catch((err) => wentWrong(err));
  return refused(answer) ? answer : { ok: true, answer: answer as Good<T> };
}

/** "Saved.", words made from the answer, or null to say nothing. */
export type SavedWords<T> = string | null | ((answer: T) => string | null);

export function saySaved<T>(say: SavedWords<T>, answer: T) {
  const words = typeof say === 'function' ? say(answer) : say;
  if (words) {
    tell(words);
  }
}

/**
 * The way every button in the app saves: one save at a time however fast it
 * is tapped, "Saved." when it is, and the reason with "Try again" when it is
 * not. Plain state and not a transition, because while one of those is
 * waiting a tap on a link does nothing. Forms use `FormPopUp`.
 */
export function useSave() {
  const [busy, setBusy] = useState(false);
  /** Also what a failure is about: this button, or this form. */
  const running = useRef(false);

  const save = useCallback(
    async <T>(
      work: () => Promise<T>,
      done: {
        /** Null when the page already shows that it worked. */
        say?: SavedWords<Good<T>>;
        after?: (answer: Good<T>) => void;
      } = {}
    ): Promise<boolean> => {
      if (running.current) {
        return false;
      }
      running.current = true;
      setBusy(true);
      tryingAgain(running);
      const r = await tried(work);
      running.current = false;
      setBusy(false);
      if (!r.ok) {
        sayNotSaved(r, () => save(work, done), running);
        return false;
      }
      done.after?.(r.answer);
      saySaved(done.say === undefined ? 'Saved.' : done.say, r.answer);
      return true;
    },
    []
  );

  return { busy, save };
}
