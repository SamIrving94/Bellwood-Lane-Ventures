'use client';

import { convertLeadToDeal } from '@/app/actions/leads/convert';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

export const ConvertButton = ({ leadId }: { leadId: string }) => {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleConvert = () => {
    setError(null);
    startTransition(async () => {
      try {
        const deal = await convertLeadToDeal(leadId);
        router.push(`/deals/${deal.id}`);
      } catch {
        // Most common cause: the lead was converted in another tab / by the
        // other founder. Refresh so the page shows the converted state.
        setError(
          'Could not move it. It may already be in the pipeline. Refreshing…'
        );
        router.refresh();
      }
    });
  };

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleConvert}
        disabled={isPending}
        className="rounded-full bg-primary px-3 py-1 font-medium text-primary-foreground text-xs hover:bg-primary/90 disabled:opacity-50"
      >
        {isPending ? 'Moving…' : 'Move to pipeline →'}
      </button>
      {error && <span className="text-red-600 text-xs">{error}</span>}
    </span>
  );
};
