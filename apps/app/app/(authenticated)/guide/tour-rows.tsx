'use client';

import { PlayIcon } from 'lucide-react';
import { useTour } from '../components/tour/tour-provider';
import type { TourId } from './tours';

export type TourRow = { id: TourId; title: string; line: string; url?: string };

/** Each row opens its page and starts the tour on it. */
export function TourRows({ rows }: { rows: TourRow[] }) {
  const start = useTour();
  return (
    <ul className="divide-y">
      {rows.map((row) => (
        <li key={row.id}>
          <button
            type="button"
            onClick={() => start(row.id, row.url)}
            className="group flex min-h-[4.25rem] w-full items-center gap-4 px-5 py-3 text-left outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-link">
              <PlayIcon aria-hidden className="ml-0.5 size-4 fill-current" />
            </span>
            <span className="min-w-0 flex-1 leading-snug">
              <span className="block font-semibold text-base">{row.title}</span>
              <span className="block text-muted-foreground text-sm">
                {row.line}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
