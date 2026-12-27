'use client';

import type { EnquiryRow } from '@/lib/enquiry-queries';
import { hasWords, together } from '@/lib/words';
import Link from 'next/link';
import { useKeptHere } from '../components/kept-here';
import { Nothing } from '../components/nothing';
import { Panel } from '../components/page-frame';
import { SearchField } from '../components/search-field';
import { buttonStyle } from '../components/seller/button-style';

/** Enough to look through. The search finds the rest. */
const STEP = 40;

export function EnquiryList({ rows }: { rows: EnquiryRow[] }) {
  const [typed, setTyped] = useKeptHere<string>('words', '');
  const [shown, setShown] = useKeptHere<number>('shown', STEP);
  const here = rows.filter((row) => hasWords(row.words, typed.trim()));
  const more = here.length - shown;

  if (rows.length === 0) {
    return (
      <Nothing
        title="No enquiries yet."
        hint="When somebody fills in a form on the website or on Facebook, it shows here."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <SearchField
        label="Find an enquiry"
        placeholder="Find a name, a place or a number"
        value={typed}
        onChange={(words) => {
          setTyped(words);
          setShown(STEP);
        }}
      />
      {here.length === 0 ? (
        <Nothing title="Nobody like that.">
          <button
            type="button"
            onClick={() => setTyped('')}
            className={`${buttonStyle(false)} px-5`}
          >
            Show everybody
          </button>
        </Nothing>
      ) : (
        <Panel flush className="@container">
          <ul>
            {here.slice(0, shown).map((row) => (
              <li key={row.id} className="border-t first:border-t-0">
                <Row row={row} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {more > 0 && (
        <button
          type="button"
          onClick={() => setShown(shown + STEP)}
          className={`${buttonStyle(false)} w-full`}
        >
          Show {Math.min(more, STEP)} more
        </button>
      )}
    </div>
  );
}

/** Where there is room, what brought them and where they are now get a column. */
function Row({ row }: { row: EnquiryRow }) {
  return (
    <Link
      href={`/quotes/${row.id}`}
      prefetch={false}
      className="flex gap-4 px-5 py-3.5 leading-snug outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
    >
      <span className="@2xl:flex min-w-0 flex-1 @2xl:gap-6 [overflow-wrap:anywhere]">
        <span className="block @2xl:w-3/5">
          <span className="block font-semibold">{row.name}</span>
          <span className="block">{together(row.place)}</span>
        </span>
        <span className="@2xl:mt-0 mt-0.5 block @2xl:w-2/5 text-muted-foreground text-sm">
          {row.from}
        </span>
      </span>
      <span className="flex shrink-0 @2xl:flex-row-reverse flex-col @2xl:items-start items-end text-right text-muted-foreground text-sm">
        <span className="@2xl:w-24">{row.when}</span>
        <span className="@2xl:w-24 @2xl:text-left">{row.stage}</span>
      </span>
    </Link>
  );
}
