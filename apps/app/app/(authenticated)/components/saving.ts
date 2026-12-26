'use client';

import { unstable_isUnrecognizedActionError } from 'next/navigation';
import { type ExternalToast, toast } from 'sonner';

/**
 * A save that never got an answer: no internet, a server that fell over, or a
 * phone still holding yesterday's version of the app after an update. Each
 * one is said in words, with the one thing to do about it.
 */

export type NotSaved = { ok: false; error: string; stale?: boolean };

const wentWrong = (err: unknown): NotSaved => {
  if (unstable_isUnrecognizedActionError(err)) {
    return {
      ok: false,
      error: 'Kept has been updated since you opened it.',
      stale: true,
    };
  }
  return {
    ok: false,
    error: navigator.onLine
      ? 'That did not save.'
      : 'No internet, so that was not saved.',
  };
};

/** Runs a save. What goes wrong on the way comes back, it is never thrown. */
export const attempt = <T extends { ok: boolean }>(
  save: Promise<T>
): Promise<T | NotSaved> => save.catch(wentWrong);

/** A save that failed is still theirs to do, so this stays up for longer. */
const SHOW_MS = 20_000;

export function sayNotSaved(
  { error, stale }: NotSaved,
  again?: () => void,
  place: Pick<ExternalToast, 'position'> = {}
) {
  toast.error(error, {
    ...place,
    duration: SHOW_MS,
    action: stale
      ? { label: 'Reload', onClick: () => window.location.reload() }
      : again && { label: 'Try again', onClick: again },
  });
}
