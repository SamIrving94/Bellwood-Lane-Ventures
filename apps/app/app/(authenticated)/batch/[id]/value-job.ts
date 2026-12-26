'use client';

import { useSyncExternalStore } from 'react';
import { tell, tryingAgain } from '../../components/notice';
import { freshPass } from '../../components/pass';
import { sayNotSaved } from '../../components/saving';

/**
 * Values a list one home at a time, until none are left. It is kept here
 * and not in the page, so you can go and do something else in the app while
 * it runs. If the app is closed it stops, and the button says "Carry on".
 */

/**
 * The sold prices we buy come at four searches every ten seconds at most, so
 * one home takes up to 20 seconds and more at once would be no quicker.
 */
const AT_A_TIME = 1;

/** Each list being valued from this device, and how many are done. */
const going = new Map<string, number>();
const watching = new Set<() => void>();

const setDone = (id: string, done: number | null) => {
  if (done === null) {
    going.delete(id);
  } else {
    going.set(id, done);
  }
  for (const tell of watching) {
    tell();
  }
};

const watch = (tell: () => void) => {
  watching.add(tell);
  return () => watching.delete(tell);
};

/** How many are done while it runs, or null when it is not running. */
export const useValuing = (id: string) =>
  useSyncExternalStore(
    watch,
    () => going.get(id) ?? null,
    () => null
  );

type Step = { processedItems: number; processedThisCall: number };

const nextOne = (id: string, again: boolean): Promise<Step | null> =>
  freshPass()
    .then(() =>
      fetch(
        `/api/admin/batch-appraise?batchId=${id}&take=${AT_A_TIME}${again ? '&again=1' : ''}`,
        { method: 'POST' }
      )
    )
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

export async function valueList(
  { id, all, done }: { id: string; all: number; done: number },
  open: (url: string) => void,
  /** Starts with the ones that went wrong last time. */
  again = false
) {
  if (going.has(id)) {
    return;
  }
  setDone(id, done);
  tryingAgain(id);
  let step: Step | null = null;
  do {
    step = await nextOne(id, again && step === null);
    if (step) {
      setDone(id, step.processedItems);
    }
  } while (step && step.processedThisCall > 0 && step.processedItems < all);
  setDone(id, null);
  if (step) {
    const url = `/batch/${id}`;
    tell('Every home on the list has been looked at.', {
      as: 'news',
      action:
        window.location.pathname === url
          ? undefined
          : { label: 'See it', onClick: () => open(url) },
    });
  } else {
    const error = navigator.onLine
      ? 'It stopped part way. What it had done is kept.'
      : 'No internet, so it stopped. What it had done is kept.';
    sayNotSaved({ ok: false, error }, undefined, id);
  }
}
