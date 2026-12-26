'use client';

import { phoneStore } from '../phone-store';
import { type LostWords, attempt } from '../saving';

/**
 * Messages on their way out. A tap on Send puts the words in the
 * conversation at once and sends them behind it. If the phone loses its
 * signal, or the page is closed halfway, they are still here afterwards,
 * marked "Not sent".
 */

export type Via = 'text' | 'email' | 'note';

export type Outgoing = {
  key: string;
  /** "Hazel", or "them". */
  to: string;
  via: Via;
  body: string;
  subject: string | null;
  /** The same words, already sent before this: not to be taken for it. */
  before: string[];
  state: 'sending' | 'sent' | 'failed';
  error: string | null;
};

export type SendAnswer = { ok: true } | { ok: false; error: string };

export type Sender = (input: {
  via: Via;
  body: string;
  subject: string | null;
  /** A second go. The server looks first, in case the first one arrived. */
  again: boolean;
}) => Promise<SendAnswer>;

/** Ours, as the server has them: enough to know one of these has landed. */
export type Landed = { id: string; text: string };

const NONE: Outgoing[] = [];

const store = phoneStore<Outgoing[]>('kept.outbox', (list) => {
  const left = list
    .filter((m) => m.state !== 'sent')
    .map((m) =>
      m.state === 'sending'
        ? {
            ...m,
            state: 'failed' as const,
            error: 'Kept closed before this went.',
          }
        : m
    );
  return left.length > 0 ? left : null;
});

export const watchOutbox = store.watch;
export const outboxFor = (path: string): Outgoing[] => store.get(path) ?? NONE;
export const nothingOut = (): Outgoing[] => NONE;

export type Unsent = { path: string; message: Outgoing };

let lastUnsent: Unsent | null = null;

/** The first message anywhere that did not go. The same object each time. */
export function firstUnsent(): Unsent | null {
  for (const path of store.paths()) {
    const message = outboxFor(path).find((m) => m.state === 'failed');
    if (message) {
      if (lastUnsent?.message !== message) {
        lastUnsent = { path, message };
      }
      return lastUnsent;
    }
  }
  return null;
}

const put = (path: string, list: Outgoing[]) =>
  store.set(path, list.length > 0 ? list : null);

const mark = (path: string, key: string, next: Partial<Outgoing>) =>
  put(
    path,
    outboxFor(path).map((m) => (m.key === key ? { ...m, ...next } : m))
  );

export const takeOut = (path: string, keys: string[]) =>
  put(
    path,
    outboxFor(path).filter((m) => !keys.includes(m.key))
  );

const NOT_SENT: LostWords = {
  offline: 'No internet just now.',
  lost: 'Kept did not answer.',
};

async function go(path: string, m: Outgoing, send: Sender, again: boolean) {
  const { via, body, subject, key } = m;
  const answer = await attempt(
    () => send({ via, body, subject, again }),
    NOT_SENT
  );
  // "Sent" stays on screen until the page has the real one: no gap.
  mark(
    path,
    key,
    answer.ok
      ? { state: 'sent', error: null }
      : { state: 'failed', error: answer.error }
  );
}

const flat = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Enough of a message to know it by. The server may add words to the end. */
const ENOUGH = 160;

const isSame = (body: string, landed: Landed) =>
  flat(landed.text).startsWith(flat(body).slice(0, ENOUGH));

export function sendOut(
  path: string,
  words: Pick<Outgoing, 'to' | 'via' | 'body' | 'subject'>,
  send: Sender,
  landed: Landed[]
) {
  const list = outboxFor(path);
  const message: Outgoing = {
    ...words,
    key: `${Date.now()}-${list.length}`,
    before: landed.filter((l) => isSame(words.body, l)).map((l) => l.id),
    state: 'sending',
    error: null,
  };
  put(path, [...list, message]);
  go(path, message, send, false);
}

export function sendAgain(path: string, message: Outgoing, send: Sender) {
  mark(path, message.key, { state: 'sending', error: null });
  go(path, message, send, true);
}

/**
 * What still has to be drawn: everything the page does not already show. A
 * message that lost its answer but did arrive goes quietly this way too.
 */
export function stillOut(list: Outgoing[], landed: Landed[]): Outgoing[] {
  const left = [...landed];
  return list.filter((m) => {
    const i = left.findIndex(
      (l) => isSame(m.body, l) && !m.before.includes(l.id)
    );
    if (i === -1) {
      return true;
    }
    // One arrival accounts for one message: "Ok" sent twice is two.
    left.splice(i, 1);
    return false;
  });
}
