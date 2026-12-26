'use client';

import { applyScorerSuggestion } from '@/app/actions/scorer-config/apply-suggestion';
import type { ScorerSuggestion } from '@repo/scouting';
import { CheckIcon } from 'lucide-react';
import { useState } from 'react';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

export type Suggestion = {
  /** "Short lease" */
  name: string;
  /** "You gave homes like that 2.1 stars, over 6 homes." */
  because: string;
  suggestion: ScorerSuggestion;
};

/** Each one changes a single number, and only when somebody taps it. */
export function Suggestions({ suggestions }: { suggestions: Suggestion[] }) {
  return (
    <Panel flush>
      <ul>
        {suggestions.map((s) => (
          <SuggestionRow key={s.name} {...s} />
        ))}
      </ul>
    </Panel>
  );
}

function SuggestionRow({ name, because, suggestion }: Suggestion) {
  const { busy, save } = useSave();
  const [done, setDone] = useState(false);
  const { currentValue, suggestedValue, direction, change, title } = suggestion;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t px-5 py-4 first:border-t-0">
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-semibold text-base leading-snug">
          Count “{name}” for {direction === 'trim' ? 'less' : 'more'}
        </p>
        <p className="mt-0.5 text-muted-foreground text-sm">
          {because} It would go from {currentValue} points to {suggestedValue}.
        </p>
      </div>
      {done ? (
        <p className="flex min-h-11 items-center gap-2 font-medium text-good-ink">
          <CheckIcon aria-hidden className="size-5" />
          Changed
        </p>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            save(
              () =>
                applyScorerSuggestion({ change, value: suggestedValue, title }),
              {
                say: 'Changed. The next scout uses it.',
                after: () => setDone(true),
              }
            )
          }
          className={`${buttonStyle(false)} flex-none px-4`}
        >
          {busy ? 'Saving…' : 'Change it'}
        </button>
      )}
    </li>
  );
}
