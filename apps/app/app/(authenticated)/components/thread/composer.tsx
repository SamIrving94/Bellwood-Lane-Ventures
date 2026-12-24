'use client';

import type { SendInput, SendResult } from '@/app/actions/inbox/send';
import { SendIcon } from 'lucide-react';
import {
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from 'react';
import { toast } from 'sonner';
import { useSellerTap } from '../seller/use-seller-tap';

/**
 * The box to type in, held at the bottom of the screen. Text, Email or
 * WhatsApp in one place, starting with the way they last wrote. A person
 * types it and presses Send: nothing here writes or sends by itself.
 */

export type Way = 'text' | 'email' | 'whatsapp';

const LABEL: Record<Way, string> = {
  text: 'Text',
  email: 'Email',
  whatsapp: 'WhatsApp',
};

/** The longest text we send (sendFromPerson in @repo/sms). */
const TEXT_MAX = 1000;

const OFFLINE = 'No signal, so it was not sent. Try again.';

/** Close enough to the end that a new message should bring you to it. */
const NEAR_END_PX = 240;

/** Opens at the newest message, and follows new ones if you are near it. */
function useNewestInView(count: number) {
  const end = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new message is the trigger
  useEffect(() => {
    const toNewest = () => end.current?.scrollIntoView({ block: 'end' });
    const page = document.documentElement;
    const fromEnd = page.scrollHeight - page.scrollTop - page.clientHeight;
    if (first.current || fromEnd < NEAR_END_PX) {
      toNewest();
      if (first.current) {
        // Text can grow when the font arrives, which would leave us short.
        document.fonts.ready.then(toNewest);
      }
    }
    first.current = false;
  }, [count]);
  return end;
}

export function Composer({
  name,
  ways,
  start,
  count,
  send,
  emailTo,
  firstSubject,
  whatsapp,
  notice,
}: {
  /** "Hazel", for "Write to Hazel". */
  name: string;
  /** The ways we can reach them. */
  ways: Way[];
  start: Way;
  /** How many messages there are: a new one scrolls into view. */
  count: number;
  send: (input: SendInput) => Promise<SendResult>;
  emailTo?: string | null;
  /** Set only for a first email: a reply keeps its own subject. */
  firstSubject?: string | null;
  whatsapp?: { dealId: string; link: string; draft: string | null } | null;
  /** A line above the box: they said STOP, or the assistant is answering. */
  notice?: ReactNode;
}) {
  const id = useId();
  const [way, setWay] = useState<Way>(start);
  const [body, setBody] = useState('');
  const [subject, setSubject] = useState(firstSubject ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const end = useNewestInView(count);
  const ready = body.trim().length > 0;

  const pick = (next: Way) => {
    setWay(next);
    setError(null);
    // The founders' own opener, ready to change. Never over typed words.
    if (next === 'whatsapp' && !ready && whatsapp?.draft) {
      setBody(whatsapp.draft);
    } else if (way === 'whatsapp' && body === whatsapp?.draft) {
      setBody('');
    }
  };

  const submit = () => {
    if (way === 'whatsapp' || !ready) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await send({
        via: way,
        body,
        subject: way === 'email' && firstSubject ? subject : null,
      }).catch((): SendResult => ({ ok: false, error: OFFLINE }));
      if (r.ok) {
        setBody('');
        toast(r.said, { position: 'top-center', duration: 6000 });
      } else {
        setError(r.error);
      }
    });
  };

  if (ways.length === 0) {
    return (
      <>
        <div className="sticky bottom-0 z-30 mt-auto border-t bg-background px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-2xl text-base text-muted-foreground">
            {notice ?? 'No phone number or email on this card yet.'}
          </div>
        </div>
        <div aria-hidden className="scroll-mb-40" ref={end} />
      </>
    );
  }

  return (
    <>
      <div className="sticky bottom-0 z-30 mt-auto border-t bg-background px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
          {notice && (
            <div className="px-1 text-[15px] text-muted-foreground">
              {notice}
            </div>
          )}
          {ways.length > 1 && (
            <div className="flex gap-1.5">
              {ways.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={w === way}
                  onClick={() => pick(w)}
                  className={`min-h-11 rounded-full px-4 text-[15px] ${
                    w === way
                      ? 'bg-accent font-semibold text-accent-foreground'
                      : 'font-medium text-muted-foreground'
                  }`}
                >
                  {LABEL[w]}
                </button>
              ))}
            </div>
          )}
          {way === 'email' && firstSubject && (
            <div>
              <label className="sr-only" htmlFor={`${id}-subject`}>
                Subject
              </label>
              <input
                id={`${id}-subject`}
                value={subject}
                maxLength={200}
                autoComplete="off"
                onChange={(e) => setSubject(e.target.value)}
                className="min-h-11 w-full rounded-2xl border bg-card px-4 text-base"
              />
            </div>
          )}
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor={`${id}-body`}>
              Write to {name}
            </label>
            <textarea
              id={`${id}-body`}
              rows={1}
              value={body}
              disabled={isPending}
              maxLength={way === 'text' ? TEXT_MAX : undefined}
              placeholder={`Write to ${name}`}
              onChange={(e) => setBody(e.target.value)}
              className="field-sizing-content max-h-[40dvh] min-h-12 min-w-0 flex-1 resize-none rounded-3xl border bg-card px-4 py-3 text-base leading-normal"
            />
            {way === 'whatsapp' && whatsapp ? (
              <WhatsAppSend
                dealId={whatsapp.dealId}
                link={whatsapp.link}
                body={body}
              />
            ) : (
              <button
                type="button"
                aria-label="Send"
                disabled={isPending || !ready}
                onClick={submit}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition active:scale-95 disabled:opacity-40"
              >
                <SendIcon aria-hidden className="h-5 w-5" />
              </button>
            )}
          </div>
          {error && (
            <p
              role="alert"
              className="px-1 font-medium text-[15px] text-destructive"
            >
              {error}
            </p>
          )}
          {!error && <Hint way={way} typing={ready} emailTo={emailTo} />}
        </div>
      </div>
      <div aria-hidden className="scroll-mb-40" ref={end} />
    </>
  );
}

/** Where it goes, once there is something to send. */
function Hint({
  way,
  typing,
  emailTo,
}: { way: Way; typing: boolean; emailTo?: string | null }) {
  if (way === 'whatsapp') {
    return (
      <p className="px-1 text-muted-foreground text-sm">
        Opens WhatsApp with these words. You press Send there.
      </p>
    );
  }
  if (!typing) {
    return null;
  }
  return (
    <p className="break-words px-1 text-muted-foreground text-sm">
      {way === 'text'
        ? 'From the Kept number. Never a price before a viewing.'
        : `Goes to ${emailTo ?? 'their email'}.`}
    </p>
  );
}

/** WhatsApp is their own app on the phone, so this opens it with the words in. */
function WhatsAppSend({
  dealId,
  link,
  body,
}: { dealId: string; link: string; body: string }) {
  const { tap } = useSellerTap(dealId);
  const words = body.trim();
  return (
    <a
      href={words ? `${link}?text=${encodeURIComponent(words)}` : link}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => tap({ kind: 'whatsapp' })}
      className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-primary-foreground transition active:scale-95"
    >
      Open
      <SendIcon aria-hidden className="h-5 w-5" />
    </a>
  );
}
