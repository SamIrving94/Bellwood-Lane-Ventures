'use client';

import { useSyncExternalStore } from 'react';
import { freshPass } from '../components/pass';

/**
 * The questions asked today, newest first, and their answers. Kept outside
 * the page, because each one costs money and takes up to half a minute: you
 * can leave, and the answer is here when you come back. Kept in the browser
 * until its tab is closed, and nowhere else.
 */

export type Asked = {
  id: string;
  question: string;
  answer: string | null;
  /** Why there is no answer. */
  problem: string | null;
};

const KEY = 'kept.research';
const MOST = 20;
/** How many earlier answers go along, so "and in Dover?" makes sense. */
const REMEMBERED = 8;

const NONE: Asked[] = [];
let asked: Asked[] | null = null;
const watching = new Set<() => void>();

const isOut = (a: Asked) => a.answer === null && a.problem === null;

function set(next: Asked[]) {
  asked = next.slice(0, MOST);
  try {
    sessionStorage.setItem(KEY, JSON.stringify(asked));
  } catch {
    // A full or a private browser: they last until the page is reloaded.
  }
  for (const tell of watching) {
    tell();
  }
}

function now(): Asked[] {
  if (asked === null) {
    let kept: Asked[] = NONE;
    try {
      kept = JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
    } catch {
      // Nothing we can read is the same as nothing asked.
    }
    asked = kept.map((a) =>
      // The page was reloaded while it was away.
      isOut(a) ? { ...a, problem: 'We lost touch with this one.' } : a
    );
  }
  return asked;
}

const change = (id: string, what: Partial<Asked>) =>
  set(now().map((a) => (a.id === id ? { ...a, ...what } : a)));

export const useAsked = () =>
  useSyncExternalStore(
    (tell) => {
      watching.add(tell);
      return () => watching.delete(tell);
    },
    now,
    () => NONE
  );

/** One at a time, so a double tap does not pay twice. */
export async function ask(question: string) {
  const earlier = now();
  if (earlier.some(isOut)) {
    return;
  }
  const id = crypto.randomUUID();
  set([{ id, question, answer: null, problem: null }, ...earlier]);
  await freshPass();
  const r: { answer?: string; error?: string } | null = await fetch(
    '/api/research/ask',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        conversation: earlier
          .filter((a) => a.answer)
          .slice(0, REMEMBERED)
          .reverse()
          .flatMap((a) => [
            { role: 'user', content: a.question },
            { role: 'assistant', content: a.answer },
          ]),
      }),
    }
  )
    .then((res) => res.json())
    .catch(() => null);
  change(
    id,
    r?.answer
      ? { answer: r.answer }
      : {
          problem:
            r?.error ??
            (navigator.onLine
              ? 'It did not answer just now.'
              : 'No internet, so that was not asked.'),
        }
  );
}

/** The same question once more, in place of the one that failed. */
export function askAgain({ id, question }: Asked) {
  set(now().filter((a) => a.id !== id));
  ask(question);
}

export const forgetAll = () => set([]);
