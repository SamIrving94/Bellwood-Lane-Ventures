'use client';

import { sendTextToSeller, setTextAssistant } from '@/app/actions/deals/texts';
import type { DealChat } from '@/lib/deal-texts';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

/**
 * The seller conversation on the card: texts in and out, and emails, in one
 * chat, oldest first. Type and send from here; no phone needed. Big text,
 * plain labels (the founders read fast; one is dyslexic).
 */

const WHO: Record<string, string> = {
  seller: 'Seller',
  system: 'Kept (automatic)',
  assistant: 'Kept assistant',
  person: 'You',
};

const MODE: Record<string, string> = {
  assistant: '🤖 The assistant is answering',
  person: '🙋 You are answering. The assistant is paused.',
  done: '✅ Address in. The assistant has stopped: over to you.',
  opted_out: '⛔ They said STOP. No more texts.',
};

const FACT_LABELS: Record<string, string> = {
  address: 'Address',
  postcode: 'Postcode',
  reason: 'Selling because',
  fullName: 'Full name',
  email: 'Email',
  callTime: 'Good time to call',
};

const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export function MessagesPanel({
  dealId,
  chat,
}: { dealId: string; chat: DealChat | null }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!chat) {
    return (
      <div className="rounded-xl border bg-card p-4 text-muted-foreground text-sm">
        Texts are not switched on yet. Run <code>pnpm migrate:add-only</code>.
      </div>
    );
  }

  const canText =
    Boolean(chat.phone) && chat.configured && chat.mode !== 'opted_out';
  const facts = Object.entries(chat.facts ?? {}).filter(([, v]) => v);

  const send = () =>
    startTransition(async () => {
      setError(null);
      const r = await sendTextToSeller(dealId, text);
      if (r.ok) {
        setText('');
        router.refresh();
      } else {
        setError(r.error);
      }
    });

  const toggle = (on: boolean) =>
    startTransition(async () => {
      await setTextAssistant(dealId, on);
      router.refresh();
    });

  return (
    <div className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-lg">Messages</h2>
        {chat.mode && (
          <span className="text-sm">{MODE[chat.mode] ?? chat.mode}</span>
        )}
      </div>
      {chat.handoverReason && chat.mode === 'person' && (
        <p className="mt-1 text-muted-foreground text-sm">
          Why: {chat.handoverReason}
        </p>
      )}
      {(chat.mode === 'assistant' || chat.mode === 'person') && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => toggle(chat.mode !== 'assistant')}
          className="mt-2 rounded-md border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
        >
          {chat.mode === 'assistant'
            ? '⏸ Pause the assistant'
            : '▶️ Let the assistant carry on'}
        </button>
      )}

      {facts.length > 0 && (
        <dl className="mt-3 grid gap-x-4 gap-y-1 rounded-lg bg-muted/50 p-3 text-sm sm:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted-foreground text-xs">
                {FACT_LABELS[k] ?? k}
              </dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <ol className="mt-4 max-h-[32rem] space-y-3 overflow-y-auto">
        {chat.items.length === 0 && (
          <li className="text-muted-foreground text-sm">
            No texts or emails yet.
          </li>
        )}
        {chat.items.map((m) => {
          const mine = m.direction === 'outbound';
          return (
            <li
              key={`${m.kind}-${m.id}`}
              className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2 text-base ${
                  mine ? 'bg-primary text-primary-foreground' : 'bg-muted'
                }`}
              >
                <p className="text-xs opacity-75">
                  {m.kind === 'email' ? '✉️ Email' : '📱 Text'} ·{' '}
                  {m.kind === 'text'
                    ? (WHO[m.author] ?? m.author)
                    : mine
                      ? 'Kept'
                      : 'Seller'}{' '}
                  · {time(m.at)}
                </p>
                {m.kind === 'email' && (
                  <p className="font-semibold">{m.subject}</p>
                )}
                <p className="whitespace-pre-wrap">{m.body}</p>
                {m.kind === 'text' &&
                  (m.status === 'failed' || m.status === 'undelivered') && (
                    <p className="mt-1 font-semibold text-sm">
                      ⚠️ Not delivered{m.error ? `: ${m.error}` : ''}
                    </p>
                  )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 border-t pt-4">
        {canText ? (
          <>
            <label htmlFor="text-seller" className="font-medium text-sm">
              Text them
            </label>
            <textarea
              id="text-seller"
              rows={3}
              value={text}
              maxLength={1000}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a text…"
              className="mt-1 w-full rounded-lg border bg-background p-3 text-base"
            />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isPending || !text.trim()}
                onClick={send}
                className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {isPending ? 'Sending…' : 'Send text'}
              </button>
              <span className="text-muted-foreground text-xs">
                Sends from the Kept number now. The assistant pauses while you
                talk.
              </span>
            </div>
            {error && (
              <p className="mt-2 text-red-700 text-sm dark:text-red-300">
                {error}
              </p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground text-sm">
            {chat.mode === 'opted_out'
              ? 'They asked for no more texts.'
              : chat.phone
                ? 'Texts are not set up yet. Add the Twilio keys (Settings → Messages).'
                : 'No UK mobile number on this card, so we cannot text them.'}
          </p>
        )}
      </div>
    </div>
  );
}
