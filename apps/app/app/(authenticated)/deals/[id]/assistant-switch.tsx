'use client';

import { setTextAssistant } from '@/app/actions/deals/texts';
import { useTransition } from 'react';
import { toast } from 'sonner';

/** Stop the text assistant for this seller, or let it carry on. */
export function AssistantSwitch({
  dealId,
  on,
}: { dealId: string; on: boolean }) {
  const [isPending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          try {
            await setTextAssistant(dealId, !on);
          } catch {
            toast.error('That did not work. Try again.');
          }
        })
      }
      className="min-h-11 rounded-xl border bg-background px-4 font-medium text-sm hover:bg-accent disabled:opacity-50"
    >
      {on ? 'Stop it' : 'Let the assistant answer'}
    </button>
  );
}
