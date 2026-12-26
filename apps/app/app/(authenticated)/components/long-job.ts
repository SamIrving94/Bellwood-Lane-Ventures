'use client';

import { useSyncExternalStore } from 'react';
import { tryingAgain } from './notice';
import { freshPass } from './pass';
import { sayNotSaved } from './saving';

/**
 * A job that is away for a while: the scout looking, a guide being written.
 * What is going on is kept here and not in a page, so you can leave, carry
 * on, and still be told how it went. It is a plain request, because server
 * actions go one at a time and would hold up every other tap.
 */
export function longJob<T extends object>(
  url: string,
  /** Said when we never heard back, which is not the same as "it failed". */
  lost: string
) {
  let out = false;
  const watching = new Set<() => void>();
  const setOut = (now: boolean) => {
    out = now;
    for (const tell of watching) {
      tell();
    }
  };
  const watch = (tell: () => void) => {
    watching.add(tell);
    return () => watching.delete(tell);
  };
  return {
    /** Is it away, sent from this device? */
    useOut: () =>
      useSyncExternalStore(
        watch,
        () => out,
        () => false
      ),
    /** What it came back with. Null when it did not, and that is said. */
    async send(body?: FormData): Promise<T | null> {
      if (out) {
        return null;
      }
      setOut(true);
      tryingAgain(url);
      const answer: (T & { error?: string }) | null = await freshPass()
        .then(() => fetch(url, { method: 'POST', body }))
        .then((r) => r.json())
        .catch(() => null);
      setOut(false);
      if (!answer || answer.error) {
        const error = answer?.error ?? lost;
        sayNotSaved({ ok: false, error }, undefined, url);
        return null;
      }
      return answer;
    },
  };
}
