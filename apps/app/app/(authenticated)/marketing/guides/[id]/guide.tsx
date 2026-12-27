'use client';

import {
  type GuideTextInput,
  saveAndPublishGuide,
  saveGuideText,
} from '@/app/actions/guides/edit';
import {
  archiveGuide,
  bringBackGuide,
  unpublishGuide,
} from '@/app/actions/guides/publish';
import { CHECKED, issueWords, mustChange } from '@/lib/guide-words';
import { brand } from '@repo/brand';
import type { GuideStatus } from '@repo/database/generated/client';
import { cn } from '@repo/design-system/lib/utils';
import { ArrowDownIcon, SearchIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useConfirm } from '../../../components/confirm';
import { AreaField } from '../../../components/form';
import { tell } from '../../../components/notice';
import { OutsideLink } from '../../../components/outside-link';
import { Panel } from '../../../components/page-frame';
import { Prose } from '../../../components/prose';
import { SaveBar } from '../../../components/save-bar';
import { useSave } from '../../../components/saving';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../../components/seller/button-style';

type Issue = {
  ruleSet?: string;
  severity?: string;
  excerpt?: string;
  problem?: string;
  suggestedFix?: string;
};

/** What was found when the first draft was checked against the rules. */
export type Check = {
  overallVerdict?: string;
  issues?: Issue[];
  substantiationNeeded?: string[];
  missingSignposts?: string[];
};

type Field = keyof GuideTextInput;

const FIELDS: { key: Field; label: string; rows: number; hint?: string }[] = [
  { key: 'h1', label: 'Headline on the page', rows: 1 },
  {
    key: 'hook',
    label: 'First lines',
    rows: 3,
    hint: 'You can leave this out.',
  },
  {
    key: 'bodyMarkdown',
    label: 'The guide',
    rows: 16,
    hint: 'Start a line with ## for a heading, or - for a bullet. Put ** on both sides of a word to make it bold.',
  },
  { key: 'ctaLine', label: 'Last line: what to do next', rows: 2 },
  { key: 'title', label: 'Title in Google', rows: 1 },
  {
    key: 'metaDescription',
    label: 'The two lines under it in Google',
    rows: 2,
    hint: 'About 140 to 160 letters reads best.',
  },
];

export function Guide({
  id,
  slug,
  status,
  stored,
  check,
}: {
  id: string;
  slug: string;
  status: GuideStatus;
  stored: GuideTextInput;
  check: Check;
}) {
  const [text, setText] = useState(stored);
  const [saved, setSaved] = useState(stored);
  const [writing, setWriting] = useState(false);
  const boxes = useRef<Partial<Record<Field, HTMLTextAreaElement | null>>>({});
  const { busy, save } = useSave();
  const confirm = useConfirm();

  const open = status === 'draft' || status === 'approved';
  const found = open ? thingsFound(check) : 0;
  const wrong = CHECKED[check.overallVerdict ?? '']?.look ?? false;
  const changed = FIELDS.some(({ key }) => text[key] !== saved[key]);
  const address = `${brand.url}/guides/${slug}`;

  const publish = async () => {
    const sure = await confirm({
      title: 'Put this guide on the website?',
      hint: 'Anybody can read it from then on. You can take it down again.',
      yes: 'Put it on the website',
    });
    if (sure) {
      save(() => saveAndPublishGuide(id, text), {
        say: 'Published. It is on the website within five minutes.',
        after: () => setSaved(text),
      });
    }
  };

  /** Goes to the words the check is about, ready to type over. */
  const find = (excerpt: string) => {
    const spot = whereIs(text, excerpt);
    if (!spot) {
      tell('Those words are not in the guide any more, so it may be fixed.');
      return;
    }
    setWriting(true);
    requestAnimationFrame(() => {
      const box = boxes.current[spot.key];
      box?.focus();
      box?.setSelectionRange(spot.at, spot.at + spot.length);
      box?.scrollIntoView({ block: 'center' });
    });
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {open && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={publish}
                className={`${buttonStyle(!wrong)} px-5 sm:flex-none`}
              >
                Put it on the website
              </button>
              <button
                type="button"
                onClick={() => setWriting((w) => !w)}
                className={`${buttonStyle(wrong)} px-5 sm:flex-none`}
              >
                {writing ? 'Read it' : 'Change the words'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  save(() => archiveGuide(id), { say: 'Put away.' })
                }
                className={`${buttonStyle(false)} px-5 sm:flex-none`}
              >
                Put it away
              </button>
            </>
          )}
          {status === 'published' && (
            <>
              <OutsideLink
                href={address}
                className={`${buttonStyle(true)} px-5 sm:flex-none`}
              >
                See it on the website
              </OutsideLink>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  save(() => unpublishGuide(id), {
                    say: 'Taken down. It is off the website within five minutes.',
                  })
                }
                className={`${buttonStyle(false)} px-5 sm:flex-none`}
              >
                Take it down
              </button>
            </>
          )}
          {status === 'archived' && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                save(() => bringBackGuide(id), { say: 'Back on your list.' })
              }
              className={`${buttonStyle(true)} px-5 sm:flex-none`}
            >
              Bring it back
            </button>
          )}
        </div>
        {status === 'published' && (
          <p className="text-muted-foreground">
            To change the words, take it down first, then put it back up.
          </p>
        )}
        {found > 0 && (
          <a
            href="#check"
            className={`${QUIET_BUTTON} -my-2 -ml-2 self-start lg:hidden`}
          >
            The check found {found} {found === 1 ? 'thing' : 'things'}
            <ArrowDownIcon aria-hidden className="size-4" />
          </a>
        )}

        {writing && open ? (
          <Panel className="flex flex-col gap-5">
            {FIELDS.map((f) => (
              <AreaField
                key={f.key}
                label={f.label}
                hint={f.hint}
                rows={f.rows}
                value={text[f.key]}
                ref={(el) => {
                  boxes.current[f.key] = el;
                }}
                onChange={(e) =>
                  setText((t) => ({ ...t, [f.key]: e.target.value }))
                }
              />
            ))}
          </Panel>
        ) : (
          <Panel className="px-5 py-7 md:px-9 md:py-9">
            <GuideText text={text} heading={text.h1 !== stored.title} />
          </Panel>
        )}

        {changed && (
          <SaveBar words="Not saved yet.">
            <button
              type="button"
              disabled={busy}
              onClick={() => setText(saved)}
              className={`${buttonStyle(false)} px-4 sm:flex-none`}
            >
              Undo my changes
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                save(() => saveGuideText(id, text), {
                  say: 'Saved. It is not on the website yet.',
                  after: () => setSaved(text),
                })
              }
              className={`${buttonStyle(true)} px-6 sm:flex-none`}
            >
              {busy ? 'Saving…' : 'Save'}
            </button>
          </SaveBar>
        )}
      </div>

      <aside className="flex flex-col gap-4">
        {open && <CheckNotes check={check} onFind={find} />}
        <Panel>
          <h2 className="font-semibold text-lg">How it looks in Google</h2>
          <div className="mt-3 [overflow-wrap:anywhere]">
            <p className="text-muted-foreground text-sm">
              {address.replace(/^https?:\/\//, '').replace(/\//g, ' › ')}
            </p>
            <p className="mt-0.5 text-info-ink text-lg leading-snug">
              {text.title}
            </p>
            <p className="mt-1 text-muted-foreground text-sm">
              {text.metaDescription}
            </p>
          </div>
        </Panel>
      </aside>
    </div>
  );
}

/** Quotes are sometimes trimmed, so the first few words will do. */
const FEW_WORDS = 6;

function whereIs(text: GuideTextInput, excerpt: string) {
  const whole = excerpt.trim();
  const start = whole.split(/\s+/).slice(0, FEW_WORDS).join(' ');
  for (const { key } of FIELDS) {
    for (const words of [whole, start]) {
      const at = text[key].toLowerCase().indexOf(words.toLowerCase());
      if (words.length > 3 && at !== -1) {
        return { key, at, length: words.length };
      }
    }
  }
  return null;
}

/** Things it says that need a source, or a place to send people for help. */
const missingFrom = (check: Check): string[] => [
  ...(check.substantiationNeeded ?? []),
  ...(check.missingSignposts ?? []),
];

const thingsFound = (check: Check): number =>
  (check.issues?.length ?? 0) + missingFrom(check).length;

function CheckNotes({
  check,
  onFind,
}: { check: Check; onFind: (excerpt: string) => void }) {
  const issues = check.issues ?? [];
  const missing = missingFrom(check);
  const verdict = CHECKED[check.overallVerdict ?? ''];
  return (
    <Panel id="check">
      <h2 className="font-semibold text-lg">What the check found</h2>
      <p
        className={cn(
          'mt-1',
          verdict?.look ? 'font-medium text-warn-ink' : 'text-muted-foreground'
        )}
      >
        {verdict?.say ??
          'This one was not checked, so read it with care before you publish.'}
      </p>
      {issues.length > 0 && (
        <ul className="mt-4">
          {issues.map((issue, i) => (
            <li
              key={`${issue.excerpt}-${i}`}
              className="border-t py-4 first:pt-3 last:pb-0"
            >
              <p
                className={cn(
                  'font-semibold text-sm',
                  mustChange(issue.severity)
                    ? 'text-bad-ink'
                    : 'text-muted-foreground'
                )}
              >
                {issueWords(issue.severity, issue.ruleSet)}
              </p>
              {issue.excerpt && (
                <blockquote className="mt-1.5 border-l-4 pl-3 text-muted-foreground">
                  {issue.excerpt}
                </blockquote>
              )}
              {issue.problem && <p className="mt-1.5">{issue.problem}</p>}
              {issue.suggestedFix && (
                <p className="mt-2 rounded-xl bg-well px-3.5 py-2.5">
                  <strong className="font-semibold">Try: </strong>
                  {issue.suggestedFix}
                </p>
              )}
              {issue.excerpt && (
                <button
                  type="button"
                  onClick={() => onFind(issue.excerpt ?? '')}
                  className={`${QUIET_BUTTON} -ml-2 mt-1`}
                >
                  <SearchIcon aria-hidden className="size-4" />
                  Go to those words
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {missing.length > 0 && (
        <div className="mt-4 border-t pt-4">
          <h3 className="font-semibold text-sm">
            Say where these come from, or leave them out
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

/** The guide in the order the website shows it, though not in its clothes. */
function GuideText({
  text,
  heading,
}: {
  text: GuideTextInput;
  /** Its headline is not the one already at the top of the page. */
  heading: boolean;
}) {
  return (
    <article className="flex flex-col gap-6">
      {(heading || text.hook) && (
        <header className="flex max-w-[38rem] flex-col gap-4">
          {heading && (
            <h2 className="font-serif text-3xl leading-tight">{text.h1}</h2>
          )}
          {text.hook && (
            <p className="text-lg text-muted-foreground leading-relaxed">
              {text.hook}
            </p>
          )}
        </header>
      )}
      <Prose wholePage={!heading}>{text.bodyMarkdown}</Prose>
      {text.ctaLine && (
        <p className="max-w-[38rem] rounded-xl bg-well px-4 py-3.5 font-medium">
          {text.ctaLine}
        </p>
      )}
    </article>
  );
}
