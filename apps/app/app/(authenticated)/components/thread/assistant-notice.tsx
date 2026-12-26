'use client';

import { setTextAssistant } from '@/app/actions/deals/texts';
import { SparklesIcon } from 'lucide-react';
import { useSave } from '../saving';

/**
 * Kept can answer texts by itself. While it does, or when it has just handed
 * over, the person who opens the conversation must know which of the two of
 * them is talking, and be able to change it with one tap.
 */
export function AssistantNotice({
  dealId,
  on,
  reason,
}: {
  dealId: string;
  on: boolean;
  /** Why it stopped, in its own words. */
  reason: string | null;
}) {
  const { busy, save } = useSave();
  return (
    <div className="flex items-center gap-2.5">
      <SparklesIcon aria-hidden className="size-4 shrink-0 text-link" />
      <p className="min-w-0 flex-1 leading-snug">
        {on
          ? 'Kept is answering their texts by itself.'
          : `Kept stopped answering. ${reason ?? ''}`}
      </p>
      <button
        type="button"
        disabled={busy}
        data-press
        onClick={() =>
          save(() => setTextAssistant(dealId, !on), {
            say: on ? 'You are answering now.' : 'Kept is answering again.',
          })
        }
        className="min-h-11 shrink-0 rounded-xl px-2.5 font-semibold text-link hover:bg-accent disabled:opacity-50"
      >
        {on ? 'Take over' : 'Let it answer'}
      </button>
    </div>
  );
}
