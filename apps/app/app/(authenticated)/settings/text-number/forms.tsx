'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { useState, useTransition } from 'react';
import {
  type ActionResult,
  connectNumber,
  saveCallSettings,
  sendTestText,
} from './actions';

function Status({ result }: { result: ActionResult | null }) {
  if (!result) {
    return null;
  }
  return result.ok ? (
    <span className="text-emerald-700 text-sm dark:text-emerald-300">
      ✅ {result.note ?? 'Saved.'}
    </span>
  ) : (
    <span className="text-red-700 text-sm dark:text-red-300">
      {result.error}
    </span>
  );
}

const input = 'w-full rounded-lg border bg-background p-3 text-base';

export function ConnectButton({ linked }: { linked: boolean }) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant={linked ? 'outline' : 'default'}
        disabled={busy}
        onClick={() => start(async () => setResult(await connectNumber()))}
      >
        {busy ? 'Connecting…' : linked ? 'Connect again' : 'Connect the number'}
      </Button>
      <Status result={result} />
    </div>
  );
}

export function CallsForm({
  initial,
}: {
  initial: { forwardTo: string; forwardName: string; onlyInHours: boolean };
}) {
  const [forwardName, setName] = useState(initial.forwardName);
  const [forwardTo, setTo] = useState(initial.forwardTo);
  const [onlyInHours, setHours] = useState(initial.onlyInHours);
  const [busy, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Who takes calls</span>
          <input
            value={forwardName}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ant"
            className={input}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Their mobile</span>
          <input
            value={forwardTo}
            onChange={(e) => setTo(e.target.value)}
            placeholder="07…"
            inputMode="tel"
            autoComplete="tel"
            className={input}
          />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={onlyInHours}
          onChange={(e) => setHours(e.target.checked)}
        />
        Only put calls through 8am to 9pm
      </label>
      <p className="text-muted-foreground text-xs">
        Leave the mobile empty and nobody gets calls: sellers hear “please text
        us”.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={busy}
          onClick={() =>
            start(async () =>
              setResult(
                await saveCallSettings({ forwardTo, forwardName, onlyInHours })
              )
            )
          }
        >
          {busy ? 'Saving…' : 'Save'}
        </Button>
        <Status result={result} />
      </div>
    </div>
  );
}

export function TestTextForm({ disabled }: { disabled: boolean }) {
  const [to, setTo] = useState('');
  const [busy, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        value={to}
        onChange={(e) => setTo(e.target.value)}
        placeholder="Your mobile, 07…"
        inputMode="tel"
        className="w-56 rounded-lg border bg-background p-3 text-base"
      />
      <Button
        variant="outline"
        disabled={disabled || busy || !to.trim()}
        onClick={() => start(async () => setResult(await sendTestText(to)))}
      >
        {busy ? 'Sending…' : 'Send test'}
      </Button>
      <Status result={result} />
    </div>
  );
}
