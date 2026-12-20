'use client';

import { Switch } from '@repo/design-system/components/ui/switch';
import { useState, useTransition } from 'react';
import { saveAlertChoices } from './actions';

/**
 * What buzzes YOUR phone. Each founder chooses for themselves: Ant can
 * keep texts on and emails off without changing Sam's.
 */
export function AlertChoices({
  choices,
  off,
}: {
  choices: { kind: string; label: string }[];
  off: string[];
}) {
  const [offNow, setOffNow] = useState<string[]>(off);
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = (kind: string, on: boolean) => {
    const next = on ? offNow.filter((k) => k !== kind) : [...offNow, kind];
    setOffNow(next);
    setError(null);
    startSaving(async () => {
      const result = await saveAlertChoices(next);
      if (!result.ok) {
        setError(result.error ?? 'Could not save.');
        setOffNow(offNow);
      }
    });
  };

  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="font-semibold">What buzzes your phone</h2>
      <p className="text-muted-foreground text-sm">
        Just for you. {saving ? 'Saving…' : 'Saved as you tap.'}
      </p>
      <ul className="mt-3 divide-y">
        {choices.map((c) => {
          const on = !offNow.includes(c.kind);
          return (
            <li key={c.kind} className="flex items-center justify-between py-3">
              <label htmlFor={`alert-${c.kind}`} className="font-medium">
                {c.label}
              </label>
              <Switch
                id={`alert-${c.kind}`}
                checked={on}
                onCheckedChange={(v) => toggle(c.kind, v)}
              />
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-destructive text-sm">{error}</p>}
    </section>
  );
}
