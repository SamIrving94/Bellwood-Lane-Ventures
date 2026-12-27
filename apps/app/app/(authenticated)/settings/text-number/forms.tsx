'use client';

import { useState } from 'react';
import { TextField } from '../../components/form';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { SwitchRow } from '../../components/switch-row';
import { connectNumber, saveCallSettings, sendTestText } from './actions';

export function ConnectButton({ linked }: { linked: boolean }) {
  const { busy, save } = useSave();
  const words = linked ? 'Connect it again' : 'Connect the number';
  return (
    <div className="flex">
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          save(connectNumber, { say: 'Texts and calls now reach the app.' })
        }
        className={buttonStyle(!linked)}
      >
        {busy ? 'Connecting…' : words}
      </button>
    </div>
  );
}

export function CallsForm({
  initial,
}: {
  initial: { forwardTo: string; forwardName: string; onlyInHours: boolean };
}) {
  const [now, setNow] = useState(initial);
  const { busy, save } = useSave();
  const set = (part: Partial<typeof now>) =>
    setNow((was) => ({ ...was, ...part }));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(() => saveCallSettings(now), {
          say: now.forwardTo.trim()
            ? 'Saved. Calls go there now.'
            : 'Saved. Callers are asked to send a text.',
        });
      }}
    >
      <Panel flush>
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <TextField
            label="Who takes the calls"
            autoComplete="off"
            value={now.forwardName}
            onChange={(e) => set({ forwardName: e.target.value })}
          />
          <TextField
            label="Their mobile"
            hint="Leave it empty and nobody gets calls."
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={now.forwardTo}
            onChange={(e) => set({ forwardTo: e.target.value })}
          />
        </div>
        <div className="border-t">
          <SwitchRow
            title="Only from 8am to 9pm"
            hint="Outside those hours, callers are asked to send a text."
            on={now.onlyInHours}
            onChange={(onlyInHours) => set({ onlyInHours })}
          />
        </div>
        <div className="flex border-t p-5">
          <button type="submit" disabled={busy} className={buttonStyle(true)}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </Panel>
    </form>
  );
}

export function TestTextForm() {
  const [to, setTo] = useState('');
  const { busy, save } = useSave();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(() => sendTestText(to), {
          say: 'Sent. It should arrive in a few seconds.',
        });
      }}
    >
      <Panel className="flex flex-wrap items-end gap-3">
        <TextField
          label="Your mobile"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="min-w-[min(100%,12rem)] flex-1"
        />
        <button
          type="submit"
          disabled={busy || !to.trim()}
          className={`${buttonStyle(false)} flex-none px-5`}
        >
          {busy ? 'Sending…' : 'Send it'}
        </button>
      </Panel>
    </form>
  );
}
