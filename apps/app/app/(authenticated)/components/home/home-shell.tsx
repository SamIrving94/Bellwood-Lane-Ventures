'use client';

import { type AskResult, askKept } from '@/app/actions/ask/ask';
import { cn } from '@repo/design-system/lib/utils';
import { BellRingIcon, ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { glideTo } from '../calm';
import { openPage } from '../layers';
import { PageBar } from '../page-bar';
import { HOME_GRID, MARGINS, WIDTHS } from '../page-widths';
import { buttonStyle } from '../seller/button-style';
import { KeptAnswer, KeptMark } from './ask-answer';
import { AskBox } from './ask-box';
import { ASK_EVENT, takeAskNext } from './ask-next';
import { HomeHeading, type ListState, useHomeTitle } from './home-heading';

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

let counter = 0;
const nextId = () => `m${Date.now()}${counter++}`;

function savedChat(): Message[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? '[]') as Message[];
  } catch {
    // Nothing saved, or storage is off: start fresh.
    return [];
  }
}

export function HomeShell({
  greeting,
  state,
  doneToday,
  suggestions,
  side,
  children,
}: {
  greeting: string;
  state: ListState;
  doneToday: number;
  suggestions: string[];
  /** What can wait. Beside the list where there is room, else under it. */
  side: ReactNode;
  children: ReactNode;
}) {
  const inChat = useSearchParams().get('chat') === '1';
  const title = useHomeTitle(state);
  const chat = useChat(inChat);
  const chatting = inChat && chat.messages.length > 0;

  if (chatting) {
    return (
      <>
        <PageBar
          title="Ask Kept"
          back={{ title: 'Your list', url: '/' }}
          pinned
          width="text"
        />
        <div
          className={cn(
            MARGINS,
            WIDTHS.text,
            'flex flex-1 flex-col gap-6 pt-2 pb-4'
          )}
        >
          <Chat {...chat} />
          <AskBox
            onAsk={chat.ask}
            thinking={chat.thinking}
            suggestions={suggestions}
            lifted
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageBar title={title} brand />
      <div className="@container w-full flex-1">
        <div className={HOME_GRID}>
          <div className="flex min-w-0 flex-col gap-6">
            <HomeHeading
              greeting={greeting}
              state={state}
              doneToday={doneToday}
            />
            <AskBox
              onAsk={chat.ask}
              thinking={chat.thinking}
              suggestions={suggestions}
              lifted={false}
            />
            {children}
          </div>
          <aside className="flex min-w-0 flex-col gap-7 @4xl:pt-[2.375rem]">
            {side}
            <AlertsHint />
          </aside>
        </div>
      </div>
    </>
  );
}

function useChat(inChat: boolean) {
  const [messages, setMessages] = useState<Message[]>([]);
  // Plain state, not a transition: a transition would hold back every tap on
  // a link until the answer was in.
  const [thinking, setThinking] = useState(false);
  const [opening, setOpening] = useState(false);
  const here = useRef(true);

  // Keep the chat when a founder taps into a card and comes back.
  useEffect(() => {
    here.current = true;
    setMessages((now) => (now.length > 0 ? now : savedChat()));
    return () => {
      here.current = false;
    };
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
  }, [messages]);

  const ask = useCallback(
    async (question: string) => {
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
      setThinking(true);
      const answer = await askKept({ question: q, history }).catch(() => null);
      if (!here.current) {
        return;
      }
      setThinking(false);
      // No answer leaves the question last, which is what offers "Ask again".
      if (answer) {
        setMessages((now) => [
          ...now,
          { id: nextId(), role: 'assistant', answer },
        ]);
        if (answer.open?.now) {
          const { path } = answer.open;
          setOpening(true);
          setTimeout(() => {
            setOpening(false);
            openPage(path);
          }, 650);
        }
      }
    },
    [inChat, messages, thinking]
  );

  // A question typed into the Find box, on this page or another.
  useEffect(() => {
    const go = () => {
      const question = takeAskNext();
      if (question) {
        ask(question);
      }
    };
    go();
    window.addEventListener(ASK_EVENT, go);
    return () => window.removeEventListener(ASK_EVENT, go);
  }, [ask]);

  const again = () => {
    const last = messages.at(-1);
    if (last?.role === 'founder') {
      setMessages((now) => now.slice(0, -1));
      ask(last.text);
    }
  };

  return { messages, thinking, opening, ask, again };
}

/** Each question with what came back. */
function turnsOf(messages: Message[]): Message[][] {
  const turns: Message[][] = [];
  for (const m of messages) {
    if (m.role === 'founder' || turns.length === 0) {
      turns.push([m]);
    } else {
      turns.at(-1)?.push(m);
    }
  }
  return turns;
}

/**
 * The question goes to the top and its answer reads down from there. So the
 * last turn is as tall as the room between the page's bar and the Ask box:
 * a short answer still has space under it to be up there.
 */
const FILLS =
  'min-h-[calc(100dvh-var(--strip)-15.5rem-env(safe-area-inset-bottom))] md:min-h-[calc(100dvh-var(--strip)-11rem)]';

function Chat({
  messages,
  thinking,
  opening,
  again,
}: ReturnType<typeof useChat>) {
  const newest = useRef<HTMLDivElement>(null);
  const cameBack = useRef(true);
  const noAnswer = !thinking && messages.at(-1)?.role === 'founder';
  const turns = turnsOf(messages);
  const question = turns.at(-1)?.[0].id;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new question is what moves it, never its answer
  useEffect(() => {
    newest.current?.scrollIntoView({
      behavior: cameBack.current ? 'instant' : glideTo(),
      block: 'start',
    });
    cameBack.current = false;
  }, [question]);

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      {turns.map((turn, i) => {
        const isLast = i === turns.length - 1;
        return (
          <div
            key={turn[0].id}
            ref={isLast ? newest : undefined}
            className={cn('flex flex-col gap-4', isLast && FILLS)}
          >
            {turn.map((m) =>
              m.role === 'founder' ? (
                <p
                  key={m.id}
                  className="max-w-[85%] animate-rise self-end rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-background text-base [overflow-wrap:anywhere] dark:bg-accent dark:text-foreground"
                >
                  {m.text}
                </p>
              ) : (
                <KeptAnswer key={m.id} answer={m.answer} />
              )
            )}
            {isLast && thinking && <Thinking />}
            {isLast && noAnswer && (
              <div className="flex animate-rise gap-2">
                <KeptMark />
                <div className="rounded-2xl rounded-tl-md border bg-card px-4 py-3">
                  <p className="text-base">That did not get an answer.</p>
                  <button
                    type="button"
                    onClick={again}
                    className={cn(buttonStyle(false), 'mt-2.5 px-4')}
                  >
                    Ask again
                  </button>
                </div>
              </div>
            )}
            {isLast && opening && (
              <div className="overflow-hidden rounded-full bg-secondary">
                <div className="h-1 w-full origin-left animate-[grow_.65s_ease-out_backwards] bg-primary" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Thinking() {
  return (
    <div className="flex animate-appear items-center gap-2">
      <KeptMark />
      <span className="flex gap-1.5 rounded-2xl rounded-tl-md border bg-card px-4 py-4">
        <span className="sr-only">Kept is looking</span>
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            aria-hidden
            style={{ animationDelay: `${dot * 0.15}s` }}
            className="size-1.5 animate-pulse rounded-full bg-muted-foreground"
          />
        ))}
      </span>
    </div>
  );
}

/** Only on a phone that is not getting them. Settings turns them on. */
function AlertsHint() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    (async () => {
      if (!('Notification' in window && 'serviceWorker' in navigator)) {
        return;
      }
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager?.getSubscription();
      setOff(!(sub && Notification.permission === 'granted'));
    })().catch(() => setOff(false));
  }, []);
  if (!off) {
    return null;
  }
  return (
    <Link
      href="/settings/phone"
      className="flex animate-appear items-center gap-3 rounded-2xl border bg-secondary/60 px-4 py-3.5 hover:bg-secondary md:hidden"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background text-link">
        <BellRingIcon aria-hidden className="size-[1.125rem]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-base leading-snug">
          Get alerts on this phone
        </span>
        <span className="block text-muted-foreground text-sm">
          New sellers and replies, the moment they land.
        </span>
      </span>
      <ChevronRightIcon
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground"
      />
    </Link>
  );
}
