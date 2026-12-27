'use client';

import {
  type BookingHours,
  CLOCKS,
  DAY_NAMES,
  type Span,
  hoursProblem,
} from '@repo/calendly/slots';
import { useState } from 'react';
import { TextField } from '../../components/form';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { SwitchRow } from '../../components/switch-row';
import { saveBookingHours } from './actions';

const A_DAY: Span = { from: '10:00', to: '17:00' };

/** "9am", "2:30pm". */
const say = (clock: string): string => {
  const [h, m] = clock.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':30' : ''}${h < 12 ? 'am' : 'pm'}`;
};

function ClockBox({
  label,
  value,
  onChange,
}: { label: string; value: string; onChange: (clock: string) => void }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="field w-auto min-w-28 flex-1"
    >
      {CLOCKS.map((c) => (
        <option key={c} value={c}>
          {say(c)}
        </option>
      ))}
    </select>
  );
}

function DayRow({
  name,
  span,
  onChange,
}: { name: string; span: Span | null; onChange: (s: Span | null) => void }) {
  return (
    <div className="border-t first:border-t-0">
      <label className="flex min-h-14 cursor-pointer items-center gap-4 px-5 py-2 hover:bg-accent/50">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-base">{name}</span>
          {!span && (
            <span className="block text-muted-foreground text-sm">
              No calls
            </span>
          )}
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={span !== null}
          onChange={(e) => onChange(e.target.checked ? A_DAY : null)}
          className="switch"
        />
      </label>
      {span && (
        <div className="flex max-w-sm flex-wrap items-center gap-x-3 gap-y-2 px-5 pb-4">
          <ClockBox
            label={`${name}, from`}
            value={span.from}
            onChange={(from) => onChange({ ...span, from })}
          />
          <span className="text-muted-foreground text-sm">to</span>
          <ClockBox
            label={`${name}, to`}
            value={span.to}
            onChange={(to) => onChange({ ...span, to })}
          />
        </div>
      )}
    </div>
  );
}

export function HoursForm({ initial }: { initial: BookingHours }) {
  const [now, setNow] = useState(initial);
  const { busy, save } = useSave();
  const set = (part: Partial<BookingHours>) =>
    setNow((was) => ({ ...was, ...part }));
  const wrong = hoursProblem(now);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(() => saveBookingHours(now), {
          say: now.on
            ? 'Saved. Sellers can pick from these times.'
            : 'Saved. Sellers cannot pick a time for now.',
        });
      }}
    >
      <Panel flush>
        <SwitchRow
          title="Let sellers pick a time"
          hint="A call is half an hour. They can pick up to two weeks ahead, and never less than an hour from now. Bank holidays and days you are away are left out."
          on={now.on}
          onChange={(on) => set({ on })}
        />
        <div className="border-t p-5">
          <TextField
            label="Who rings them"
            hint="Sellers see this name."
            autoComplete="off"
            maxLength={40}
            value={now.hostName}
            onChange={(e) => set({ hostName: e.target.value })}
            className="max-w-80"
          />
        </div>
        <div className="border-t">
          {DAY_NAMES.map((name, i) => (
            <DayRow
              key={name}
              name={name}
              span={now.days[i]}
              onChange={(span) =>
                set({ days: now.days.map((d, n) => (n === i ? span : d)) })
              }
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t p-5">
          <button type="submit" disabled={busy} className={buttonStyle(true)}>
            {busy ? 'Saving…' : 'Save'}
          </button>
          {wrong && (
            <p role="alert" className="font-medium text-bad-ink text-sm">
              {wrong}
            </p>
          )}
        </div>
      </Panel>
    </form>
  );
}
