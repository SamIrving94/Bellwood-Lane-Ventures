'use client';

import type { Proposal } from '@/lib/ask/plan';
import { SidebarTrigger } from '@repo/design-system/components/ui/sidebar';
import {
  ArrowUpIcon,
  BellRingIcon,
  CalendarCheckIcon,
  CheckIcon,
  ChevronRightIcon,
  ListTodoIcon,
  Loader2Icon,
  MailIcon,
  MessageSquareIcon,
  MicIcon,
  SparklesIcon,
  UserPlusIcon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import { type AskResult, askKept, runAskProposal } from '../../actions/ask/ask';
import { AskPicture } from './ask-pictures';

export type HomeData = {
  hello: string;
  summary: string;
  suggestions: string[];
  due: {
    dealId: string;
    name: string;
    note: string | null;
    when: string;
    overdue: boolean;
  }[];
  dueMore: number;
  latest: {
    id: string;
    kind: 'new_lead' | 'seller_email' | 'call_booked' | 'seller_text';
    title: string;
    dealId: string;
    name: string;
    ago: string;
  }[];
  actions: {
    count: number;
    top: { id: string; title: string; priority: string }[];
  };
};

type Message =
  | { id: string; role: 'founder'; text: string }
  | { id: string; role: 'assistant'; answer: AskResult };

const STORE = 'kept.ask.v1';

const KIND_ICON = {
  new_lead: UserPlusIcon,
  seller_email: MailIcon,
  call_booked: CalendarCheckIcon,
  seller_text: MessageSquareIcon,
} as const;

const KIND_TONE = {
  new_lead: 'bg-emerald-100 text-emerald-800',
  seller_email: 'bg-sky-100 text-sky-800',
  call_booked: 'bg-amber-100 text-amber-800',
  seller_text: 'bg-violet-100 text-violet-800',
} as const;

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

export function AskHome({ data }: { data: HomeData }) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [thinking, startThinking] = useTransition();
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [alertsOn, setAlertsOn] = useState<boolean | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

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
      const history = messages.map((m) =>
        m.role === 'founder'
          ? { role: 'founder' as const, text: m.text }
          : { role: 'assistant' as const, text: m.answer.reply }
      );
      setMessages((prev) => [
        ...prev,
        { id: nextId(), role: 'founder', text: q },
      ]);
      setText('');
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
    [messages, thinking, router]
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

  const clear = () => {
    setMessages([]);
    setOpening(null);
  };

  const chatting = messages.length > 0 || thinking;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] w-full max-w-2xl flex-col md:min-h-dvh">
      {/* Slim top bar: menu, wordmark, alerts */}
      <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-1">
        <SidebarTrigger className="-ml-1" />
        <span className="font-semibold text-base tracking-tight">
          kept<span className="text-wax">.</span>
        </span>
        {chatting ? (
          <button
            type="button"
            onClick={clear}
            className="flex h-9 items-center gap-1 rounded-full px-3 text-muted-foreground text-sm hover:bg-accent"
          >
            <XIcon className="h-4 w-4" />
            Clear
          </button>
        ) : (
          <Link
            href="/settings/phone"
            aria-label="Phone alerts"
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-accent"
          >
            <BellRingIcon
              className={`h-5 w-5 ${alertsOn ? 'text-leaf' : 'text-muted-foreground'}`}
            />
          </Link>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-6 px-4 pb-6">
        {/* Greeting */}
        {!chatting && (
          <div className="pt-6 motion-safe:animate-[fadeUp_.4s_ease-out]">
            <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-forest leading-tight">
              {data.hello}
            </h1>
            <p className="mt-1 text-body">{data.summary}</p>
          </div>
        )}

        {/* Conversation */}
        {chatting && (
          <div className="flex flex-col gap-4 pt-2" aria-live="polite">
            {messages.map((m) =>
              m.role === 'founder' ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-forest px-4 py-2.5 text-[15px] text-white">
                    {m.text}
                  </p>
                </div>
              ) : (
                <AssistantBubble key={m.id} answer={m.answer} />
              )
            )}
            {thinking && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <SparklesIcon className="h-4 w-4 text-leaf" />
                <span className="flex gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-leaf/60 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-leaf/60 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-leaf/60" />
                </span>
              </div>
            )}
            {opening && (
              <div className="overflow-hidden rounded-full bg-soft">
                <div className="h-1 w-full origin-left animate-[grow_.65s_ease-out_forwards] bg-leaf" />
              </div>
            )}
            <div ref={endRef} className="scroll-mb-44" />
          </div>
        )}

        {/* The ask box */}
        <form
          onSubmit={onSubmit}
          className={`sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 md:bottom-4 ${chatting ? 'mt-auto' : ''}`}
        >
          <div className="flex items-end gap-2 rounded-3xl border border-hair bg-white p-2 pl-4 shadow-[0_8px_30px_rgba(31,51,43,0.10)] focus-within:border-leaf dark:bg-card">
            <SparklesIcon className="mb-3 h-5 w-5 shrink-0 text-leaf" />
            <textarea
              ref={inputRef}
              value={text}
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
                    : 'bg-soft text-forest hover:bg-hair'
                }`}
              >
                <MicIcon className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!text.trim() || thinking}
                aria-label="Ask"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-leaf text-white transition hover:bg-leaf-dark disabled:opacity-40"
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

        {/* Suggestions */}
        {!chatting && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {data.suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => ask(s)}
                className="shrink-0 rounded-full border border-hair bg-white/70 px-4 py-2 text-forest text-sm transition hover:border-leaf hover:bg-accent active:scale-[0.97] dark:bg-card"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Alerts hint, only when this device is not getting them */}
        {!chatting && alertsOn === false && (
          <Link
            href="/settings/phone"
            className="flex items-center gap-3 rounded-2xl bg-forest p-4 text-white"
          >
            <BellRingIcon className="h-6 w-6 shrink-0" />
            <span className="flex-1">
              <span className="block font-medium">
                Get alerts on this phone
              </span>
              <span className="block text-sm text-white/80">
                New leads and seller replies, the moment they land.
              </span>
            </span>
            <ChevronRightIcon className="h-5 w-5" />
          </Link>
        )}

        {/* Today's to-dos */}
        {!chatting && data.due.length > 0 && (
          <section>
            <SectionTitle>To do today</SectionTitle>
            <ul className="overflow-hidden rounded-2xl border border-hair bg-white dark:bg-card">
              {data.due.map((d) => (
                <li
                  key={d.dealId}
                  className="border-hair border-b last:border-b-0"
                >
                  <Link
                    href={`/deals/${d.dealId}`}
                    className="flex items-center gap-3 px-4 py-3 active:bg-accent"
                  >
                    <span
                      className={`w-14 shrink-0 font-medium text-sm tabular-nums ${d.overdue ? 'text-destructive' : 'text-forest'}`}
                    >
                      {d.overdue ? 'Late' : d.when}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-forest">
                        {d.name}
                      </span>
                      {d.note && (
                        <span className="block truncate text-body text-sm">
                          {d.note}
                        </span>
                      )}
                    </span>
                    <ChevronRightIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
            {data.dueMore > 0 && (
              <Link href="/pipeline" className="mt-2 block text-leaf text-sm">
                And {data.dueMore} more on the pipeline
              </Link>
            )}
          </section>
        )}

        {/* Latest */}
        {!chatting && (
          <section>
            <SectionTitle>Latest</SectionTitle>
            {data.latest.length === 0 ? (
              <p className="rounded-2xl border border-hair border-dashed p-4 text-body text-sm">
                Nothing new this week. New leads, emails and booked calls show
                up here.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.latest.map((l) => {
                  const Icon = KIND_ICON[l.kind];
                  return (
                    <li key={l.id}>
                      <Link
                        href={`/deals/${l.dealId}`}
                        className="flex items-center gap-3 rounded-2xl border border-hair bg-white px-3 py-3 transition active:scale-[0.99] dark:bg-card"
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${KIND_TONE[l.kind]}`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-forest">
                            {l.title}
                          </span>
                          <span className="block truncate text-body text-sm">
                            {l.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-muted-foreground text-xs">
                          {l.ago}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Founder to-dos from Today */}
        {!chatting && data.actions.count > 0 && (
          <Link
            href="/"
            className="flex items-center gap-3 rounded-2xl border border-hair bg-soft px-4 py-3"
          >
            <ListTodoIcon className="h-5 w-5 shrink-0 text-forest" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-forest">
                {data.actions.count} decision
                {data.actions.count === 1 ? '' : 's'} waiting on Today
              </span>
              {data.actions.top[0] && (
                <span className="block truncate text-body text-sm">
                  {data.actions.top[0].title}
                </span>
              )}
            </span>
            <ChevronRightIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        )}
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 font-semibold text-muted-foreground text-xs uppercase tracking-[0.14em]">
      {children}
    </h2>
  );
}

function AssistantBubble({ answer }: { answer: AskResult }) {
  return (
    <div className="flex flex-col gap-2 motion-safe:animate-[fadeUp_.3s_ease-out]">
      <div className="flex gap-2">
        <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest font-semibold text-white text-xs">
          k<span className="text-wax">.</span>
        </span>
        <p className="max-w-[88%] rounded-2xl rounded-tl-md bg-white px-4 py-2.5 text-[15px] text-forest leading-relaxed shadow-sm dark:bg-card">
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
                className="flex items-center gap-3 rounded-xl border border-hair bg-white px-3 py-2.5 active:bg-accent dark:bg-card"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-forest">
                    {c.name}
                  </span>
                  <span className="block truncate text-body text-xs">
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
          className="ml-9 inline-flex w-fit items-center gap-1 rounded-full bg-accent px-4 py-2 font-medium text-forest text-sm"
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
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-emerald-800 text-sm motion-safe:animate-[fadeUp_.25s_ease-out]">
        <CheckIcon className="h-4 w-4" />
        {note}
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-leaf/40 bg-white p-3 dark:bg-card">
      <p className="text-forest text-sm">{proposal.label}</p>
      {state === 'error' && (
        <p className="mt-1 text-destructive text-xs">{note}</p>
      )}
      <button
        type="button"
        onClick={run}
        disabled={state === 'busy'}
        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-leaf px-4 py-2 font-medium text-sm text-white hover:bg-leaf-dark disabled:opacity-60"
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
