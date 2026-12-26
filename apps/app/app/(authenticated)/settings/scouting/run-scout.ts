'use client';

import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { sayNotSaved } from '../../components/saving';

/**
 * Sending the scout out. It is away for up to five minutes, so what is
 * going on is kept here and not in the page: you can leave, carry on, and
 * still be told what it found.
 */

let out = false;
const watching = new Set<() => void>();
const setOut = (now: boolean) => {
  out = now;
  for (const tell of watching) {
    tell();
  }
};

/** Is it out looking, sent from this device? */
export const useScoutOut = () =>
  useSyncExternalStore(
    (tell) => {
      watching.add(tell);
      return () => watching.delete(tell);
    },
    () => out,
    () => false
  );

const LONG_MS = 20_000;

const foundWords = (found: number) =>
  found === 0
    ? 'The scout is back. Nothing new this time.'
    : `The scout is back with ${found} new ${found === 1 ? 'home' : 'homes'}.`;

export async function sendScout(show: () => void, onBack: () => void) {
  if (out) {
    return;
  }
  setOut(true);
  const answer = await fetch('/api/scout-run', { method: 'POST' })
    .then((r) => r.json())
    .catch(() => null);
  setOut(false);
  if (!answer || answer.error) {
    sayNotSaved({
      ok: false,
      error:
        answer?.error ??
        'We lost touch with the scout. It may still be looking, so check the Scout page in five minutes.',
    });
    return;
  }
  toast(foundWords(answer.found), {
    description: answer.missed
      ? 'Some of the places it asks did not answer.'
      : undefined,
    duration: LONG_MS,
    action: answer.found ? { label: 'See them', onClick: show } : undefined,
  });
  onBack();
}
