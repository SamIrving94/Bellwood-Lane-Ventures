'use client';

import { cn } from '@repo/design-system/lib/utils';
import { ArrowUpIcon, MessageCircleIcon } from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from 'react';
import { useFadeEnds } from '../fade-ends';
import { type TapSeller, useSellerTap } from '../seller/taps';
import { type Way, clearDraft, useDraft, writeDraft } from './drafts';
import { sendOut } from './outbox';
import type { Sending } from './outgoing';
import { askedToWrite } from './write-to';

/**
 * The box to type in, at the bottom of the screen. Text, email, WhatsApp or a
 * note to ourselves in one place, starting with the way they last wrote. A
 * person types it and presses Send: nothing here writes or sends by itself.
 */

const LABEL: Record<Way, string> = {
  text: 'Text',
  email: 'Email',
  whatsapp: 'WhatsApp',
  note: 'Note',
};

/** The longest text we send (sendFromPerson in @repo/sms). */
const TEXT_MAX = 1000;

/** Say how much room is left once it is nearly gone. */
const NEARLY_FULL = 850;

/** Keeps the keyboard up: a tap on a button does not leave the box. */
const stayInBox = (e: { preventDefault: () => void }) => e.preventDefault();

export function Composer({
  beside = false,
  sending,
  name,
  ways,
  start,
  emailTo,
  firstSubject,
  whatsapp,
  notice,
}: {
  /** Next to what we know: the cursor waits until somebody asks for it. */
  beside?: boolean;
  sending: Sending;
  /** "Hazel", for "Text Hazel". */
  name: string;
  /** The ways we can reach them, and a note when they have a card. */
  ways: Way[];
  start: Way;
  emailTo?: string | null;
  /** Set only for a first email: a reply keeps its own subject. */
  firstSubject?: string | null;
  whatsapp?: { seller: TapSeller; link: string; draft: string | null } | null;
  /** A line above the box: they said STOP, or Kept is answering. */
  notice?: ReactNode;
}) {
  const { path, landed, send } = sending;
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const waysRow = useRef<HTMLFieldSetElement>(null);
  useFadeEnds(waysRow);
  const draft = useDraft(path);
  const way = draft.way && ways.includes(draft.way) ? draft.way : start;
  const { body } = draft;
  const subject = draft.subject ?? firstSubject ?? '';
  const ready = body.trim().length > 0;
  const askSubject = way === 'email' && Boolean(firstSubject);

  // A computer has a keyboard waiting. On a phone it would cover the page.
  useEffect(() => {
    const asked = askedToWrite(path);
    if (window.matchMedia('(pointer: fine)').matches && (asked || !beside)) {
      box.current?.focus({ preventScroll: true });
    }
  }, [path, beside]);

  const pick = (next: Way) => {
    // The founders' own opener, ready to change. Never over typed words.
    const opener = whatsapp?.draft ?? null;
    if (next === 'whatsapp' && !ready && opener) {
      writeDraft(path, { way: next, body: opener });
    } else if (way === 'whatsapp' && body === opener) {
      writeDraft(path, { way: next, body: '' });
    } else {
      writeDraft(path, { way: next });
    }
    box.current?.focus({ preventScroll: true });
  };

  const submit = () => {
    if (!ready || way === 'whatsapp') {
      return;
    }
    sendOut(
      path,
      {
        to: name,
        via: way,
        body: body.trim(),
        subject: askSubject ? subject.trim() || (firstSubject ?? null) : null,
      },
      send,
      landed
    );
    clearDraft(path);
    // The new message is at the very end. Go to it from wherever you were.
    box.current
      ?.closest('[data-thread]')
      ?.querySelector('[data-thread-scroll]')
      ?.scrollTo({ top: 0 });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // Enter is a new line, as in an email. A phone has no other way to get one.
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  };

  if (ways.length === 0) {
    return (
      <Foot>
        <p className="px-1 py-1 text-muted-foreground">
          {notice ?? 'No phone number or email on this card yet.'}
        </p>
      </Foot>
    );
  }

  const isNote = way === 'note';
  return (
    <Foot>
      {notice && (
        <div className="mb-2 px-1 text-muted-foreground text-sm">{notice}</div>
      )}
      <div
        data-tour="write"
        className={cn(
          'group rounded-[1.375rem] border border-input bg-card shadow-sm transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring',
          isNote && 'border-warn-line bg-warn-soft'
        )}
      >
        {askSubject && (
          <div className="flex items-center border-b px-4">
            <label
              htmlFor={`${id}-subject`}
              className="shrink-0 pr-2 text-muted-foreground text-sm"
            >
              Subject
            </label>
            <input
              id={`${id}-subject`}
              value={subject}
              maxLength={200}
              autoComplete="off"
              onChange={(e) => writeDraft(path, { subject: e.target.value })}
              className="min-h-11 w-full min-w-0 bg-transparent font-medium text-base outline-none"
            />
          </div>
        )}
        <label className="sr-only" htmlFor={`${id}-body`}>
          {isNote ? 'Write a note' : `Write to ${name}`}
        </label>
        <textarea
          ref={box}
          id={`${id}-body`}
          rows={1}
          value={body}
          maxLength={way === 'text' ? TEXT_MAX : undefined}
          placeholder={isNote ? 'A note, just for us' : `Write to ${name}`}
          onChange={(e) => writeDraft(path, { body: e.target.value })}
          onKeyDown={onKeyDown}
          aria-describedby={`${id}-hint`}
          className="field-sizing-content block max-h-[34dvh] min-h-12 w-full resize-none bg-transparent px-4 pt-3 pb-1 text-base leading-normal outline-none placeholder:text-muted-foreground/80"
        />
        <Hint
          id={`${id}-hint`}
          way={way}
          length={body.length}
          emailTo={emailTo}
        />
        <div className="flex items-center gap-2 p-1.5">
          <fieldset
            ref={waysRow}
            className="scrollbar-none flex min-w-0 flex-1 gap-0.5 overflow-x-auto"
          >
            <legend className="sr-only">How to send it</legend>
            {ways.length > 1 &&
              ways.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={w === way}
                  onMouseDown={stayInBox}
                  onClick={() => pick(w)}
                  className={cn(
                    'min-h-11 shrink-0 rounded-full px-3 text-sm outline-offset-[-2px] transition-colors max-[359px]:px-2',
                    w === way
                      ? 'bg-secondary font-semibold text-foreground'
                      : 'font-medium text-muted-foreground hover:text-foreground',
                    w === way && isNote && 'bg-warn-tint text-warn-ink'
                  )}
                >
                  {LABEL[w]}
                </button>
              ))}
          </fieldset>
          {way === 'whatsapp' && whatsapp ? (
            <WhatsAppSend
              path={path}
              seller={whatsapp.seller}
              link={whatsapp.link}
              body={body}
            />
          ) : (
            <button
              type="button"
              aria-label={isNote ? 'Save the note' : `Send the ${way}`}
              disabled={!ready}
              data-press
              onMouseDown={stayInBox}
              onClick={submit}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:bg-muted disabled:text-muted-foreground"
            >
              <ArrowUpIcon aria-hidden className="size-5" strokeWidth={2.5} />
            </button>
          )}
        </div>
      </div>
    </Foot>
  );
}

function Foot({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-20 shrink-0 bg-background pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {/* What scrolls past fades out here instead of being cut. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-full h-6 bg-gradient-to-t from-background to-transparent"
      />
      {/* On the same edges as the messages above it (thread-frame.tsx). */}
      <div className="mx-auto w-full max-w-2xl px-4 md:px-6">{children}</div>
    </div>
  );
}

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="font-sans">{children}</kbd>
);

/** Where it goes. There while you are in the box, or it has words in it. */
function Hint({
  id,
  way,
  length,
  emailTo,
}: { id: string; way: Way; length: number; emailTo?: string | null }) {
  const left = TEXT_MAX - length;
  const words = {
    text:
      length > NEARLY_FULL
        ? `${left} ${left === 1 ? 'letter' : 'letters'} left.`
        : 'From the Kept number. No price before a viewing.',
    email: `Goes to ${emailTo ?? 'their email'}.`,
    whatsapp: 'Opens WhatsApp with these words. You press Send there.',
    note: 'They never see this.',
  }[way];
  return (
    <p
      id={id}
      className={cn(
        'hidden justify-between gap-3 px-4 pt-0.5 text-muted-foreground text-xs group-focus-within:flex',
        length > 0 && 'flex'
      )}
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{words}</span>
      {way !== 'whatsapp' && (
        <span className="mouse:inline hidden shrink-0">
          <Key>Ctrl</Key> + <Key>Enter</Key>{' '}
          {way === 'note' ? 'saves' : 'sends'}
        </span>
      )}
    </p>
  );
}

/** WhatsApp is their own app on the phone, so this opens it with the words in. */
function WhatsAppSend({
  path,
  seller,
  link,
  body,
}: { path: string; seller: TapSeller; link: string; body: string }) {
  const { tap } = useSellerTap(seller);
  const words = body.trim();
  return (
    <a
      href={words ? `${link}?text=${encodeURIComponent(words)}` : link}
      target="_blank"
      rel="noopener noreferrer"
      data-press
      onClick={() => {
        tap({ kind: 'whatsapp' });
        clearDraft(path);
      }}
      className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 font-semibold text-primary-foreground text-sm"
    >
      <MessageCircleIcon aria-hidden className="size-[1.125rem]" />
      Open
    </a>
  );
}
