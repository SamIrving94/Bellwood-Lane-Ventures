'use client';

import { sendTextToSeller, setTextAssistant } from '@/app/actions/deals/texts';
import type { ChatItem, DealChat } from '@/lib/deal-texts';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';

/**
 * The seller conversation on the card: texts in and out, and emails, in one
 * chat, oldest first. The card shows the latest few; "Open the chat" (or the
 * 💬 Text button at the top of the card, which links to #texts) opens it
 * full screen like a phone's messages app, with the box to type in at the
 * bottom. Big text, plain labels (the founders read fast; one is dyslexic).
 */

export const CHAT_HASH = '#texts';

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

function who(m: ChatItem): string {
  if (m.kind === 'text') {
    return WHO[m.author] ?? m.author;
  }
  return m.direction === 'outbound' ? 'Kept' : 'Seller';
}

function Bubble({ m }: { m: ChatItem }) {
  const mine = m.direction === 'outbound';
  return (
    <li className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2 text-base ${
          mine
            ? 'rounded-br-sm bg-primary text-primary-foreground'
            : 'rounded-bl-sm bg-muted'
        }`}
      >
        <p className="text-xs opacity-75">
          {m.kind === 'email' ? '✉️ Email' : '📱 Text'} · {who(m)} · {time(m.at)}
        </p>
        {m.kind === 'email' && <p className="font-semibold">{m.subject}</p>}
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
}

function cannotTextReason(chat: DealChat): string {
  if (chat.mode === 'opted_out') {
    return 'They asked for no more texts.';
  }
  if (!chat.phone) {
    return 'No UK mobile number on this card, so we cannot text them.';
  }
  return 'Texts are not set up yet. See Settings → Text number.';
}

/** The type-and-send box. Enter makes a new line; the button sends. */
function Composer({
  dealId,
  chat,
  onSent,
}: {
  dealId: string;
  chat: DealChat;
  onSent: () => void;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const canText =
    Boolean(chat.phone) && chat.configured && chat.mode !== 'opted_out';

  if (!canText) {
    return (
      <p className="text-muted-foreground text-sm">{cannotTextReason(chat)}</p>
    );
  }
  const send = () =>
    startTransition(async () => {
      setError(null);
      const r = await sendTextToSeller(dealId, text);
      if (r.ok) {
        setText('');
        onSent();
      } else {
        setError(r.error);
      }
    });
  return (
    <div>
      <div className="flex items-end gap-2">
        <label htmlFor={`text-seller-${dealId}`} className="sr-only">
          Text them
        </label>
        <textarea
          id={`text-seller-${dealId}`}
          rows={2}
          value={text}
          maxLength={1000}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a text…"
          className="min-h-11 flex-1 resize-none rounded-2xl border bg-background px-4 py-2 text-base"
        />
        <button
          type="button"
          disabled={isPending || !text.trim()}
          onClick={send}
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {isPending ? 'Sending…' : 'Send'}
        </button>
      </div>
      <p className="mt-1 text-muted-foreground text-xs">
        Sends from the Kept number now. The assistant pauses while you talk.
        Never a price before a viewing.
      </p>
      {error && (
        <p className="mt-1 text-red-700 text-sm dark:text-red-300">{error}</p>
      )}
    </div>
  );
}

function AssistantSwitch({
  dealId,
  chat,
}: {
  dealId: string;
  chat: DealChat;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  if (!(chat.mode === 'assistant' || chat.mode === 'person')) {
    return null;
  }
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          await setTextAssistant(dealId, chat.mode !== 'assistant');
          router.refresh();
        })
      }
      className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
    >
      {chat.mode === 'assistant'
        ? '⏸ Pause the assistant'
        : '▶️ Let the assistant carry on'}
    </button>
  );
}

function Facts({ chat }: { chat: DealChat }) {
  const facts = Object.entries(chat.facts ?? {}).filter(([, v]) => v);
  if (facts.length === 0) {
    return null;
  }
  return (
    <dl className="grid gap-x-4 gap-y-1 rounded-lg bg-muted/50 p-3 text-sm sm:grid-cols-2">
      {facts.map(([k, v]) => (
        <div key={k}>
          <dt className="text-muted-foreground text-xs">
            {FACT_LABELS[k] ?? k}
          </dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Full screen, like a phone's messages app. */
function ChatScreen({
  dealId,
  chat,
  sellerName,
  onClose,
}: {
  dealId: string;
  chat: DealChat;
  sellerName: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const end = useRef<HTMLLIElement>(null);
  // Newest at the bottom, in view, whenever the chat opens or grows.
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [chat.items.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Messages with ${sellerName ?? 'the seller'}`}
      className="fixed inset-0 z-50 flex flex-col bg-background md:inset-y-6 md:right-6 md:left-auto md:w-[28rem] md:rounded-2xl md:border md:shadow-2xl"
    >
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-base hover:bg-accent"
        >
          ← Back
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-lg">
            {sellerName || 'Seller'}
          </p>
          {chat.mode && (
            <p className="truncate text-muted-foreground text-xs">
              {MODE[chat.mode] ?? chat.mode}
            </p>
          )}
        </div>
        <AssistantSwitch dealId={dealId} chat={chat} />
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        <Facts chat={chat} />
        <ol className="space-y-3">
          {chat.items.length === 0 && (
            <li className="text-muted-foreground text-sm">
              No texts or emails yet.
            </li>
          )}
          {chat.items.map((m) => (
            <Bubble key={`${m.kind}-${m.id}`} m={m} />
          ))}
          <li ref={end} aria-hidden />
        </ol>
      </div>
      <footer className="border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Composer dealId={dealId} chat={chat} onSent={() => router.refresh()} />
      </footer>
    </div>
  );
}

const PREVIEW = 3;

export function MessagesPanel({
  dealId,
  chat,
  sellerName = null,
}: {
  dealId: string;
  chat: DealChat | null;
  sellerName?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // The 💬 Text button links to #texts, so the chat also opens from a
  // shared link or the phone's back/forward.
  useEffect(() => {
    const sync = () => setOpen(window.location.hash === CHAT_HASH);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const openChat = () => {
    window.location.hash = CHAT_HASH;
  };
  const close = useCallback(() => {
    // Drop the hash without a new history entry, so the Text button works
    // again next time.
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search
    );
    setOpen(false);
  }, []);

  if (!chat) {
    return (
      <div className="rounded-xl border bg-card p-4 text-muted-foreground text-sm">
        Texts are not switched on yet. Run <code>pnpm migrate:add-only</code>.
      </div>
    );
  }

  const latest = chat.items.slice(-PREVIEW);
  const hidden = chat.items.length - latest.length;

  return (
    <div id="messages" className="rounded-xl border bg-card p-4 sm:p-5">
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
      <div className="mt-2 flex flex-wrap gap-2">
        <AssistantSwitch dealId={dealId} chat={chat} />
      </div>

      <div className="mt-3">
        <Facts chat={chat} />
      </div>

      <ol className="mt-4 space-y-3">
        {chat.items.length === 0 && (
          <li className="text-muted-foreground text-sm">
            No texts or emails yet.
          </li>
        )}
        {hidden > 0 && (
          <li className="text-center text-muted-foreground text-xs">
            {hidden} earlier {hidden === 1 ? 'message' : 'messages'}
          </li>
        )}
        {latest.map((m) => (
          <Bubble key={`${m.kind}-${m.id}`} m={m} />
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
        <button
          type="button"
          onClick={openChat}
          className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90"
        >
          💬 Open the chat
        </button>
        <span className="text-muted-foreground text-xs">
          Full screen, with every message and the box to reply.
        </span>
      </div>

      {open && (
        <ChatScreen
          dealId={dealId}
          chat={chat}
          sellerName={sellerName}
          onClose={close}
        />
      )}
      {/* Keeps the card fresh when a reply lands while the chat is open. */}
      {open && <AutoRefresh onTick={() => router.refresh()} />}
    </div>
  );
}

/** While the chat is open, look for new messages every 20 seconds. */
function AutoRefresh({ onTick }: { onTick: () => void }) {
  useEffect(() => {
    const id = window.setInterval(onTick, 20_000);
    return () => window.clearInterval(id);
  }, [onTick]);
  return null;
}
