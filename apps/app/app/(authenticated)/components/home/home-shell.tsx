'use client';

import { type AskResult, askKept, runAskProposal } from '@/app/actions/ask/ask';
import type { Proposal } from '@/lib/ask/plan';
import { SidebarTrigger } from '@repo/design-system/components/ui/sidebar';
import {
  ArrowLeftIcon,
  ArrowUpIcon,
  BellRingIcon,
  CheckIcon,
  ChevronRightIcon,
  Loader2Icon,
  MicIcon,
  SparklesIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import { AskPicture } from './ask-pictures';
import { useFreshList } from './use-fresh-list';

/**
 * Home: the Ask box on top (founders, 20 Dec 2026: "ask it anything should
 * be what I land on first"), and under it the page it is given, which is the
 * list of sellers who need someone (page.tsx).
 *
 * A chat takes over the screen and has its own address, `/?chat=1`. So Back
 * on the phone, or the Home button, always returns to the list, and coming
 * back from a card the chat opened returns to the chat.
 */

type Message =
  | { id: string; role: 'founder'; text: string }
  | { id: string; role: 'assistant'; answer: AskResult };

const STORE = 'kept.ask.v1';
const CHAT_PATH = '/?chat=1';

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult:
    | ((e: {
        results: ArrayLike<
          ArrayLike<{ transcript: string }> & { isFinal: boolean }
        >;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function speechRecognition(): (new () => SpeechRec) | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRec;
    webkitSpeechRecognition?: new () => SpeechRec;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

let counter = 0;
const nextId = () => `m${Date.now()}${counter++}`;

export function HomeShell({
  heading,
  suggestions,
  children,
}: {
  /** The greeting and the number. */
  heading: ReactNode;
  /** Questions to tap, shown once the box is tapped. */
  suggestions: string[];
  children: ReactNode;
}) {
  const router = useRouter();
  const inChat = useSearchParams().get('chat') === '1';
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [thinking, startThinking] = useTransition();
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [alertsOn, setAlertsOn] = useState<boolean | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const chatting = inChat && (messages.length > 0 || thinking);
  useFreshList(!chatting);

  // Keep the chat when a founder taps into a card and comes back.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORE);
      if (saved) {
        setMessages(JSON.parse(saved) as Message[]);
      }
    } catch {
      // Nothing saved, or storage is off: start fresh.
    }
    setCanListen(speechRecognition() !== null);
    // Is this device getting alerts? Only a hint: Settings → Phone app
    // is where it is turned on.
    (async () => {
      if (!('Notification' in window) || !('serviceWorker' in navigator)) {
        setAlertsOn(null);
        return;
      }
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager?.getSubscription();
      setAlertsOn(Boolean(sub) && Notification.permission === 'granted');
    })().catch(() => setAlertsOn(null));
  }, []);

  useEffect(() => {
    if (messages.length === 0) {
      return;
    }
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-20)));
    } catch {
      // Storage full or off: the chat still works, it just is not kept.
    }
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const ask = useCallback(
    (question: string) => {
      const q = question.trim();
      if (!q || thinking) {
        return;
      }
      // A question asked from the list starts a new chat.
      const earlier = inChat ? messages : [];
      const history = earlier.map((m) =>
        m.role === 'founder'
          ? { role: 'founder' as const, text: m.text }
          : { role: 'assistant' as const, text: m.answer.reply }
      );
      setMessages([...earlier, { id: nextId(), role: 'founder', text: q }]);
      if (!inChat) {
        window.history.pushState(null, '', CHAT_PATH);
        window.scrollTo(0, 0);
      }
      setText('');
      setAsking(false);
      inputRef.current?.blur();
      startThinking(async () => {
        let answer: AskResult;
        try {
          answer = await askKept({ question: q, history });
        } catch {
          answer = {
            reply: 'Something went wrong. Try again in a moment.',
            open: null,
            cardIds: [],
            proposals: [],
            cards: [],
            view: null,
            picture: null,
          };
        }
        setMessages((prev) => [
          ...prev,
          { id: nextId(), role: 'assistant', answer },
        ]);
        if (answer.open?.now) {
          setOpening(answer.open.name);
          const path = answer.open.path;
          setTimeout(() => {
            router.push(path);
          }, 650);
        }
      });
    },
    [inChat, messages, thinking, router]
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(text);
  };

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Rec = speechRecognition();
    if (!Rec) {
      return;
    }
    const rec = new Rec();
    rec.lang = 'en-GB';
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          finalText += r[0].transcript;
        } else {
          interim += r[0].transcript;
        }
      }
      setText(`${finalText}${interim}`);
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (finalText.trim()) {
        ask(finalText);
      }
    };
    rec.onerror = () => {
      setListening(false);
    };
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const toList = () => {
    setOpening(null);
    router.push('/');
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] w-full max-w-2xl flex-col md:min-h-dvh">
      {/* Slim top bar: wordmark and alerts, or the way back from a chat */}
      <div className="flex min-h-12 items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <SidebarTrigger className="-ml-1 hidden md:flex" />
        {chatting ? (
          <button
            type="button"
            onClick={toList}
            className="-ml-2 flex min-h-11 items-center gap-1.5 rounded-full px-2 font-medium text-base hover:bg-accent"
          >
            <ArrowLeftIcon className="h-5 w-5" />
            Back to your list
          </button>
        ) : (
          <>
            <span className="font-semibold text-lg tracking-tight">
              kept<span className="text-wax">.</span>
            </span>
            <Link
              href="/settings/phone"
              aria-label="Phone alerts"
              className="-mr-2 ml-auto flex h-11 w-11 items-center justify-center rounded-full hover:bg-accent"
            >
              <BellRingIcon
                className={`h-5 w-5 ${alertsOn ? 'text-primary' : 'text-muted-foreground'}`}
              />
            </Link>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-6 px-4 pb-6">
        {!chatting && (
          <div className="pt-1" data-tour="home-count">
            {heading}
          </div>
        )}

        {/* Conversation */}
        {chatting && (
          <div className="flex flex-col gap-4 pt-2" aria-live="polite">
            {messages.map((m) =>
              m.role === 'founder' ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-background text-base dark:bg-accent">
                    {m.text}
                  </p>
                </div>
              ) : (
                <AssistantBubble key={m.id} answer={m.answer} />
              )
            )}
            {thinking && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <SparklesIcon className="h-4 w-4 text-primary" />
                <span className="flex gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary/60" />
                </span>
              </div>
            )}
            {opening && (
              <div className="overflow-hidden rounded-full bg-secondary">
                <div className="h-1 w-full origin-left animate-[grow_.65s_ease-out_forwards] bg-primary" />
              </div>
            )}
            <div ref={endRef} className="scroll-mb-44" />
          </div>
        )}

        {/* The ask box */}
        <form
          onSubmit={onSubmit}
          data-tour="home-ask"
          className={`sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 md:bottom-4 ${chatting ? 'mt-auto' : ''}`}
        >
          <div
            className={`flex items-end gap-2 rounded-3xl border bg-card p-2 pl-4 focus-within:border-primary ${chatting ? 'shadow-[0_8px_30px_rgba(31,51,43,0.10)]' : ''}`}
          >
            <SparklesIcon className="mb-3 h-5 w-5 shrink-0 text-primary" />
            <textarea
              ref={inputRef}
              value={text}
              onFocus={() => setAsking(true)}
              onBlur={() => setAsking(false)}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  ask(text);
                }
              }}
              rows={1}
              enterKeyHint="send"
              placeholder={listening ? 'Listening…' : 'Ask Kept anything…'}
              aria-label="Ask Kept anything"
              className="max-h-32 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base outline-none placeholder:text-muted-foreground"
            />
            {canListen && !text.trim() ? (
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'Stop listening' : 'Speak'}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
                  listening
                    ? 'animate-pulse bg-wax text-white'
                    : 'bg-secondary text-foreground hover:bg-accent'
                }`}
              >
                <MicIcon className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!text.trim() || thinking}
                aria-label="Ask"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40"
              >
                {thinking ? (
                  <Loader2Icon className="h-5 w-5 animate-spin" />
                ) : (
                  <ArrowUpIcon className="h-5 w-5" />
                )}
              </button>
            )}
          </div>
        </form>

        {/* Things to ask, once the box is tapped: out of the way till then */}
        {!chatting && asking && !text.trim() && (
          <div className="-mt-3 flex flex-wrap gap-2">
            {suggestions.map((q) => (
              <button
                key={q}
                type="button"
                // Keeps the box in focus, or these vanish before the tap lands.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => ask(q)}
                className="min-h-11 rounded-full border bg-card px-4 py-2 text-left text-sm transition hover:border-primary hover:bg-accent active:scale-[0.97]"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {!chatting && children}

        {/* Alerts hint, only when this device is not getting them */}
        {!chatting && alertsOn === false && (
          <Link
            href="/settings/phone"
            className="flex items-center gap-3 rounded-2xl border bg-secondary px-4 py-3"
          >
            <BellRingIcon className="h-5 w-5 shrink-0" />
            <span className="flex-1">
              <span className="block font-medium">
                Get alerts on this phone
              </span>
              <span className="block text-muted-foreground text-sm">
                New leads and seller replies, the moment they land.
              </span>
            </span>
            <ChevronRightIcon className="h-5 w-5 text-muted-foreground" />
          </Link>
        )}
      </div>
    </div>
  );
}

function AssistantBubble({ answer }: { answer: AskResult }) {
  return (
    <div className="flex flex-col gap-2 motion-safe:animate-[fadeUp_.3s_ease-out]">
      <div className="flex gap-2">
        <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground font-semibold text-background text-xs">
          k<span className="text-wax">.</span>
        </span>
        <p className="max-w-[88%] rounded-2xl rounded-tl-md border bg-card px-4 py-2.5 text-base text-foreground leading-relaxed">
          {answer.reply}
        </p>
      </div>
      {answer.picture && <AskPicture view={answer.picture} />}
      {answer.cards.length > 0 && (
        <ul className="ml-9 flex flex-col gap-1.5">
          {answer.cards.map((c) => (
            <li key={c.id}>
              <Link
                href={`/deals/${c.id}`}
                className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5 active:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">
                    {c.name}
                  </span>
                  <span className="block truncate text-muted-foreground text-sm">
                    {c.stageName}
                    {c.next ? ` · ${c.next}` : ' · no next step'}
                  </span>
                </span>
                <ChevronRightIcon className="h-4 w-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {answer.open && !answer.open.now && (
        <Link
          href={answer.open.path}
          className="ml-9 inline-flex w-fit items-center gap-1 rounded-full bg-accent px-4 py-2 font-medium text-accent-foreground text-base"
        >
          Open {answer.open.name}
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      )}
      {answer.proposals.length > 0 && (
        <div className="ml-9 flex flex-col gap-2">
          {answer.proposals.map((p) => (
            <ProposalButton
              key={`${p.type}-${p.dealId}-${p.label}`}
              proposal={p}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProposalButton({ proposal }: { proposal: Proposal }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>(
    'idle'
  );
  const [note, setNote] = useState<string | null>(null);
  const router = useRouter();

  const run = async () => {
    setState('busy');
    const { label: _label, ...payload } = proposal;
    const result = await runAskProposal(payload).catch(() => ({
      ok: false as const,
      error: 'That did not work.',
    }));
    if (result.ok) {
      setState('done');
      setNote(result.done);
      if ('vibrate' in navigator) {
        navigator.vibrate?.(15);
      }
      router.refresh();
    } else {
      setState('error');
      setNote(result.error);
    }
  };

  if (state === 'done') {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-accent-foreground text-base motion-safe:animate-[fadeUp_.25s_ease-out]">
        <CheckIcon className="h-4 w-4" />
        {note}
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-primary/40 bg-card p-3">
      <p className="text-base">{proposal.label}</p>
      {state === 'error' && (
        <p className="mt-1 text-destructive text-sm">{note}</p>
      )}
      <button
        type="button"
        onClick={run}
        disabled={state === 'busy'}
        className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-5 font-medium text-base text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {state === 'busy' ? (
          <Loader2Icon className="h-4 w-4 animate-spin" />
        ) : (
          <CheckIcon className="h-4 w-4" />
        )}
        Do it
      </button>
    </div>
  );
}
