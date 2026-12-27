'use client';

import { hasWords } from '@/lib/words';
import { MessageSquareIcon } from 'lucide-react';
import Link from 'next/link';
import { useKeptHere } from '../../components/kept-here';
import { Nothing } from '../../components/nothing';
import { Panel, Section } from '../../components/page-frame';
import { SearchField } from '../../components/search-field';
import { buttonStyle } from '../../components/seller/button-style';

export type Change = {
  id: string;
  emoji: string;
  title: string;
  intro: string;
  area: string;
  /** "December 2026", the heading it goes under. */
  month: string;
  /** "24 Dec". */
  day: string;
  comments: number;
};

/** Enough to look through. The search finds the rest. */
const STEP = 25;

function byMonth(changes: Change[]) {
  const months: { title: string; changes: Change[] }[] = [];
  for (const change of changes) {
    const last = months.at(-1);
    if (last?.title === change.month) {
      last.changes.push(change);
    } else {
      months.push({ title: change.month, changes: [change] });
    }
  }
  return months;
}

export function Changes({
  changes,
  areas,
}: { changes: Change[]; areas: string[] }) {
  const [typed, setTyped] = useKeptHere<string>('words', '');
  const [area, setArea] = useKeptHere<string>('area', '');
  const [shown, setShown] = useKeptHere<number>('shown', STEP);
  const here = changes.filter(
    (c) =>
      (!area || c.area === area) &&
      hasWords(`${c.title} ${c.intro} ${c.area}`, typed.trim())
  );
  const more = here.length - shown;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="min-w-0 flex-1">
          <SearchField
            label="Find a change"
            placeholder="Find a change"
            value={typed}
            onChange={(words) => {
              setTyped(words);
              setShown(STEP);
            }}
          />
        </div>
        <select
          aria-label="Part of the app"
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            setShown(STEP);
          }}
          className="field sm:w-60"
        >
          <option value="">Every part of the app</option>
          {areas.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </div>

      {here.length === 0 && (
        <Nothing title="Nothing like that.">
          <button
            type="button"
            onClick={() => {
              setTyped('');
              setArea('');
            }}
            className={`${buttonStyle(false)} px-5`}
          >
            Show everything
          </button>
        </Nothing>
      )}
      {byMonth(here.slice(0, shown)).map((month) => (
        <Section key={month.title} title={month.title}>
          <Panel flush>
            <ul>
              {month.changes.map((change) => (
                <li key={change.id} className="border-t first:border-t-0">
                  <ChangeRow change={change} />
                </li>
              ))}
            </ul>
          </Panel>
        </Section>
      ))}
      {more > 0 && (
        <button
          type="button"
          onClick={() => setShown(shown + STEP)}
          className={`${buttonStyle(false)} w-full`}
        >
          Show {Math.min(more, STEP)} more
        </button>
      )}
    </>
  );
}

function ChangeRow({ change }: { change: Change }) {
  return (
    <Link
      href={`/changelog/${change.id}`}
      prefetch={false}
      className="@container flex gap-3.5 px-5 py-3.5 leading-snug outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
    >
      <span aria-hidden className="w-[1.75rem] shrink-0 text-center text-xl">
        {change.emoji}
      </span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className="block font-semibold">{change.title}</span>
        <span className="mt-0.5 line-clamp-2 text-muted-foreground text-sm">
          {change.intro}
        </span>
        {/* Beside the words where there is room for both. */}
        <span className="mt-0.5 block @min-[17rem]:hidden text-muted-foreground text-sm">
          {change.day}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1 text-muted-foreground text-sm">
        <span className="@max-[17rem]:hidden">{change.day}</span>
        {change.comments > 0 && (
          <span className="flex items-center gap-1 tabular-nums">
            <MessageSquareIcon aria-hidden className="size-4" />
            {change.comments}
            <span className="sr-only">
              {change.comments === 1 ? ' comment' : ' comments'}
            </span>
          </span>
        )}
      </span>
    </Link>
  );
}
