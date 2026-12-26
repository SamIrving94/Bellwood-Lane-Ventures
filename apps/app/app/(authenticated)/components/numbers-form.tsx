'use client';

import { cn } from '@repo/design-system/lib/utils';
import { type ReactNode, useId, useState } from 'react';
import { FoldRow } from './fold-row';
import { TextField } from './form';
import { FormPopUp } from './form-pop-up';
import { Panel } from './page-frame';
import { type SavedWords, useSave } from './saving';
import { buttonStyle } from './seller/button-style';

/**
 * Numbers that Kept works with, to look at and to change. Each group is one
 * closed line that says what is in it. A bar comes up when something has been
 * changed, and nothing counts until it is saved.
 */

export type NumberRow = {
  key: string;
  label: string;
  hint?: string;
  /** Before or after the box: "£", "%", "points". */
  unit: string;
  /** What Kept uses now. */
  now: number;
  /** What we started with. */
  first: number;
  min?: number;
  max?: number;
};

export type NumberGroup = {
  title: string;
  about: string;
  /** How it stands, when "15% to 25%" would not say it. */
  status?: string;
  rows: NumberRow[];
};

const NOISE = /[£%,\s]/g;
const shown = (n: number) => n.toLocaleString('en-GB');

/** What was typed, as a number. Null when it is not one. */
const read = (typed: string): number | null => {
  const clean = typed.replace(NOISE, '');
  const n = Number(clean);
  return clean && Number.isFinite(n) ? n : null;
};

const withUnit = (n: number, unit: string) => {
  if (unit.startsWith('£')) {
    return `£${shown(n)}${unit.slice(1)}`;
  }
  return unit === '%' ? `${shown(n)}%` : `${shown(n)} ${unit}`;
};

/** Why this cannot be saved, or null when it can. */
const wrongWith = (row: NumberRow, typed: string): string | null => {
  const n = read(typed);
  const { min = 0, max = Number.POSITIVE_INFINITY } = row;
  if (n === null) {
    return 'This has to be a number.';
  }
  if (n < min) {
    return `The lowest it can be is ${withUnit(min, row.unit)}.`;
  }
  return n > max
    ? `The highest it can be is ${withUnit(max, row.unit)}.`
    : null;
};

type Edits = Record<string, string>;

/** Everything in the group at a glance: "15% to 25%". */
const range = (rows: NumberRow[]) => {
  const units = new Set(rows.map((r) => r.unit));
  const [unit] = units;
  if (units.size > 1 || unit === undefined) {
    return null;
  }
  const all = rows.map((r) => r.now);
  const low = Math.min(...all);
  const high = Math.max(...all);
  return low === high
    ? withUnit(low, unit)
    : `${withUnit(low, unit)} to ${withUnit(high, unit)}`;
};

export function NumbersForm({
  groups,
  why = false,
  say,
  onSave,
}: {
  groups: NumberGroup[];
  /** Go over the changes, and ask for a word on why, before saving. */
  why?: boolean;
  say: string;
  /** Every number, changed or not, and what changed in words. */
  onSave: (
    numbers: Record<string, number>,
    changes: string
  ) => Promise<unknown>;
}) {
  const [edits, setEdits] = useState<Edits>({});
  const [asking, setAsking] = useState(false);
  const { busy, save } = useSave();

  const rows = groups.flatMap((g) => g.rows);
  const changed = rows.filter((row) => {
    const typed = edits[row.key];
    return typed !== undefined && read(typed) !== row.now;
  });
  const wrong = changed.some((row) => wrongWith(row, edits[row.key] ?? ''));
  const ours = rows.every((row) => row.now === row.first);

  const keep = (reason: string) => {
    const numbers = Object.fromEntries(
      rows.map((row) => [row.key, read(edits[row.key] ?? '') ?? row.now])
    );
    const what = changed
      .map(
        (row) =>
          `${row.label} ${withUnit(numbers[row.key] ?? row.now, row.unit)}, was ${withUnit(row.now, row.unit)}`
      )
      .join('. ');
    return onSave(numbers, reason.trim() ? `${reason.trim()} (${what})` : what);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (changed.length === 0 || wrong) {
          return;
        }
        if (why) {
          setAsking(true);
        } else {
          save(() => keep(''), { say, then: () => setEdits({}) });
        }
      }}
      className="flex flex-col gap-4"
    >
      <Panel flush>
        {groups.map((group) => {
          const mine = group.rows.filter((row) => changed.includes(row));
          return (
            <FoldRow
              key={group.title}
              title={group.title}
              look={mine.length > 0}
              status={
                mine.length > 0
                  ? `${mine.length} changed, not saved yet`
                  : (group.status ?? range(group.rows))
              }
            >
              <p className="text-muted-foreground">{group.about}</p>
              <div className="-mb-3 mt-2">
                {group.rows.map((row) => (
                  <NumberBox
                    key={row.key}
                    row={row}
                    typed={edits[row.key] ?? shown(row.now)}
                    changed={changed.includes(row)}
                    onChange={(typed) =>
                      setEdits((was) => ({ ...was, [row.key]: typed }))
                    }
                  />
                ))}
              </div>
            </FoldRow>
          );
        })}
      </Panel>

      {changed.length > 0 && (
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 flex animate-rise flex-wrap items-center gap-2 rounded-2xl border bg-card p-3 shadow-lg md:bottom-4">
          <p className="min-w-40 flex-1 pl-2 font-medium" role="status">
            {wrong
              ? 'One of these is not right yet.'
              : `${changed.length} changed, not saved yet.`}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => setEdits({})}
            className={`${buttonStyle(false)} px-4 sm:flex-none`}
          >
            Leave them
          </button>
          <button
            type="submit"
            disabled={busy || wrong}
            className={`${buttonStyle(true)} px-5 sm:flex-none`}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      )}

      {!ours && changed.length === 0 && (
        <button
          type="button"
          onClick={() =>
            setEdits(
              Object.fromEntries(rows.map((r) => [r.key, shown(r.first)]))
            )
          }
          className="min-h-11 self-start rounded-lg px-2 font-semibold text-link text-sm"
        >
          Go back to the numbers we started with
        </button>
      )}

      <WhyPopUp
        open={asking}
        onClose={() => setAsking(false)}
        changes={changed.map((row) => ({
          key: row.key,
          label: row.label,
          was: withUnit(row.now, row.unit),
          now: withUnit(read(edits[row.key] ?? '') ?? row.now, row.unit),
        }))}
        say={say}
        onSave={async (reason) => {
          await keep(reason);
          setEdits({});
        }}
      />
    </form>
  );
}

function NumberBox({
  row,
  typed,
  changed,
  onChange,
}: {
  row: NumberRow;
  typed: string;
  changed: boolean;
  onChange: (typed: string) => void;
}) {
  const id = useId();
  const wrong = changed ? wrongWith(row, typed) : null;
  const pound = row.unit.startsWith('£');
  const after = pound ? row.unit.slice(1) : row.unit;
  let under: ReactNode = row.hint;
  if (wrong) {
    under = wrong;
  } else if (changed) {
    under = `It was ${withUnit(row.now, row.unit)}.`;
  }
  return (
    <div className="flex min-h-16 items-center justify-between gap-4 border-t py-2 first:border-t-0">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block font-medium">
          {row.label}
        </label>
        {under && (
          <p
            id={`${id}-hint`}
            role={wrong ? 'alert' : undefined}
            className={cn(
              'text-sm',
              wrong && 'font-medium text-bad-ink',
              !wrong && (changed ? 'text-warn-ink' : 'text-muted-foreground')
            )}
          >
            {under}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {pound && <span aria-hidden>£</span>}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={typed}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={wrong ? true : undefined}
          aria-describedby={under ? `${id}-hint` : undefined}
          className="field w-24! text-right tabular-nums"
        />
        {after && <span className="w-14 text-sm">{after}</span>}
      </div>
    </div>
  );
}

function WhyPopUp({
  open,
  onClose,
  changes,
  say,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  changes: { key: string; label: string; was: string; now: string }[];
  say: SavedWords<unknown>;
  onSave: (reason: string) => Promise<unknown>;
}) {
  const [reason, setReason] = useState('');
  return (
    <FormPopUp
      open={open}
      onClose={onClose}
      title="Save these changes?"
      hint="The old numbers are kept, so you can go back to them."
      say={say}
      onSave={async () => {
        await onSave(reason);
        setReason('');
      }}
    >
      <ul className="flex flex-col gap-1.5">
        {changes.map((c) => (
          <li key={c.key} className="flex justify-between gap-4">
            <span className="min-w-0">{c.label}</span>
            <span className="shrink-0 tabular-nums">
              <span className="text-muted-foreground">{c.was} to </span>
              <strong className="font-semibold">{c.now}</strong>
            </span>
          </li>
        ))}
      </ul>
      <TextField
        label="Why? (you can leave this empty)"
        maxLength={90}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
    </FormPopUp>
  );
}
