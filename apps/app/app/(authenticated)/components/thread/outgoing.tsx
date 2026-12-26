'use client';

import { VIA_WORD } from '@/lib/seller-people';
import { TODAY } from '@/lib/uk-time';
import { CircleAlertIcon } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { BUBBLE, DayLine, OURS } from './bubble';
import { writeDraft } from './drafts';
import {
  type Landed,
  type Outgoing,
  type Sender,
  nothingOut,
  outboxFor,
  sendAgain,
  stillOut,
  takeOut,
  watchOutbox,
} from './outbox';

/** Long after the answer, the page must have it, whatever the words became. */
const SETTLED_MS = 8000;

/** This conversation's messages on their way out. Same list everywhere. */
export const useOutbox = (path: string): Outgoing[] =>
  useSyncExternalStore(watchOutbox, () => outboxFor(path), nothingOut);

const SMALL_BUTTON =
  'min-h-11 rounded-xl px-3 font-semibold text-link text-sm hover:bg-accent';

/** Everything a page gives so that words typed on it can be sent. */
export type Sending = {
  /** The conversation's own address. */
  path: string;
  /** What we have sent that the page already shows. */
  landed: Landed[];
  send: Sender;
};

/**
 * What we have just written, in the conversation before the server has it.
 * Drawn exactly like the real one, which quietly takes its place.
 */
export function OutgoingMessages({
  path,
  landed,
  send,
  today,
  empty,
}: Sending & {
  /** The conversation already has a line for today. */
  today: boolean;
  /** Nothing has been said yet, by anybody. */
  empty: boolean;
}) {
  const all = useOutbox(path);
  const waiting = stillOut(all, landed);

  useEffect(() => {
    const arrived = all.filter((m) => !waiting.includes(m)).map((m) => m.key);
    if (arrived.length > 0) {
      takeOut(path, arrived);
    }
  });
  useEffect(() => {
    const sent = all.filter((m) => m.state === 'sent').map((m) => m.key);
    if (sent.length === 0) {
      return;
    }
    const timer = setTimeout(() => takeOut(path, sent), SETTLED_MS);
    return () => clearTimeout(timer);
  }, [all, path]);

  if (waiting.length === 0) {
    return empty ? (
      <p className="px-4 py-10 text-center text-muted-foreground">
        Nothing said yet.
      </p>
    ) : null;
  }
  return (
    <section className={today ? 'mt-4' : 'mt-6 first:mt-0'}>
      {!today && <DayLine>{TODAY}</DayLine>}
      <ol className="flex flex-col gap-4">
        {waiting.map((m) => {
          const note = m.via === 'note';
          const failed = m.state === 'failed';
          return (
            <li key={m.key} className="flex animate-rise flex-col items-end">
              <p
                className="mb-1 px-1 text-muted-foreground text-xs"
                aria-live="polite"
              >
                {VIA_WORD[m.via]}
                {' · '}
                {m.state === 'sending' && (note ? 'Saving…' : 'Sending…')}
                {m.state === 'sent' && (note ? 'Saved' : 'Sent')}
                {failed && (note ? 'Not saved' : 'Not sent')}
              </p>
              <div
                className={`${BUBBLE} ${note ? OURS.note : OURS.said} ${
                  failed ? 'opacity-70' : ''
                }`}
              >
                {m.subject && (
                  <p className="break-words font-semibold text-sm">
                    {m.subject}
                  </p>
                )}
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {m.body}
                </p>
              </div>
              {failed && (
                <div role="alert" className="mt-1.5 max-w-[86%]">
                  <p className="flex items-start justify-end gap-1.5 px-1 font-medium text-bad-ink text-sm">
                    <CircleAlertIcon
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0"
                    />
                    {m.error}
                  </p>
                  <div className="-mr-2 flex justify-end">
                    <button
                      type="button"
                      className={SMALL_BUTTON}
                      onClick={() => sendAgain(path, m, send)}
                    >
                      Try again
                    </button>
                    <button
                      type="button"
                      className={SMALL_BUTTON}
                      onClick={() => {
                        writeDraft(path, {
                          way: m.via,
                          body: m.body,
                          subject: m.subject,
                        });
                        takeOut(path, [m.key]);
                      }}
                    >
                      Change it
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
