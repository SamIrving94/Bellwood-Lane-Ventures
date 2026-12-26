'use client';

import { tidyPostcode } from '@/lib/seller-form';
import { SearchIcon } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { CopyButton } from '../components/copy-button';
import { AreaField, TextField } from '../components/form';
import { Panel, Section } from '../components/page-frame';
import { Prose } from '../components/prose';
import { QUIET_BUTTON, buttonStyle } from '../components/seller/button-style';
import { Bone } from '../components/shell/bones';
import { type Asked, ask, askAgain, forgetAll, useAsked } from './asked';

/** What people ask most, for whatever postcode is in the box. */
const READY: [title: string, ask: (postcode: string) => string][] = [
  [
    'What have homes sold for?',
    (pc) =>
      `What have homes sold for lately near ${pc}? Give the price per square foot for each kind of home.`,
  ],
  [
    'Which agents are busy?',
    (pc) =>
      `Which five estate agents have the most homes for sale in ${pc}? Give their phone numbers if you have them.`,
  ],
  [
    'Is there a flood risk?',
    (pc) =>
      `What are the risks for a home in ${pc}: flooding, planning history, conservation area, listed buildings?`,
  ],
  [
    'How fast do homes sell?',
    (pc) =>
      `How long do homes take to sell in ${pc}, and how have prices moved over the last five years?`,
  ],
];

function Answer({ a }: { a: Asked }) {
  const id = useId();
  return (
    <article aria-labelledby={id} className="animate-appear">
      <Panel className="flex flex-col gap-3">
        <h3
          id={id}
          className="font-semibold text-lg leading-snug [overflow-wrap:anywhere]"
        >
          {a.question}
        </h3>
        {a.answer && (
          <>
            <Prose>{a.answer}</Prose>
            <div className="-mx-3 -mb-2 flex">
              <CopyButton text={a.answer} label="Copy the answer" />
            </div>
          </>
        )}
        {a.problem && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="font-medium text-bad-ink text-base">{a.problem}</p>
            <button
              type="button"
              onClick={() => askAgain(a)}
              className={`${buttonStyle(false)} flex-none px-4`}
            >
              Ask again
            </button>
          </div>
        )}
        {!(a.answer || a.problem) && (
          <div role="status" className="space-y-3">
            <p className="text-base text-muted-foreground">
              Looking it up. This can take half a minute, and you can leave the
              page.
            </p>
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-11/12" />
            <Bone className="h-4 w-3/5" />
          </div>
        )}
      </Panel>
    </article>
  );
}

export function Research() {
  // A link from a home fills the question in. Asking costs money, so it
  // still waits for the button.
  const filled = useSearchParams().get('q') ?? '';
  const [postcode, setPostcode] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const [question, setQuestion] = useState(filled);
  const box = useRef<HTMLDivElement>(null);
  const asked = useAsked();
  const busy = asked.some((a) => a.answer === null && a.problem === null);

  const askReady = (words: (postcode: string) => string) => {
    const tidy = tidyPostcode(postcode);
    if (!tidy) {
      setWrong(
        postcode.trim()
          ? 'That is not a UK postcode.'
          : 'Put a postcode in first.'
      );
      box.current?.querySelector('input')?.focus();
      return;
    }
    setPostcode(tidy);
    ask(words(tidy));
  };
  const askTyped = () => {
    if (question.trim() && !busy) {
      ask(question.trim());
      setQuestion('');
    }
  };

  return (
    <>
      <Panel className="flex flex-col gap-4">
        <div ref={box}>
          <TextField
            label="Postcode"
            hint="All of it, or just the first half."
            error={wrong}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={postcode}
            onChange={(e) => {
              setPostcode(e.target.value);
              setWrong(null);
            }}
            className="max-w-64"
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {READY.map(([title, words]) => (
            <button
              key={title}
              type="button"
              disabled={busy}
              onClick={() => askReady(words)}
              className={`${buttonStyle(false)} justify-start px-4 text-left`}
            >
              {title}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askTyped();
          }}
          className="flex flex-col gap-3 border-t pt-4"
        >
          <AreaField
            label="Or ask anything"
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                askTyped();
              }
            }}
          />
          <button
            type="submit"
            disabled={busy || !question.trim()}
            className={`${buttonStyle(true)} px-5 sm:self-start`}
          >
            <SearchIcon aria-hidden className="size-[1.125rem]" />
            {busy ? 'Looking it up…' : 'Ask'}
          </button>
        </form>
      </Panel>
      {asked.length > 0 && (
        <Section
          title="Answers"
          side={
            !busy && (
              <button
                type="button"
                onClick={forgetAll}
                className={QUIET_BUTTON}
              >
                Clear them
              </button>
            )
          }
        >
          {asked.map((a) => (
            <Answer key={a.id} a={a} />
          ))}
        </Section>
      )}
    </>
  );
}
