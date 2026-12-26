'use client';

import { enrichLeadById } from '@/app/actions/leads/enrich';
import { useState, useTransition } from 'react';

export function EnrichLeadButton({
  leadId,
  label = '✨ Enrich this property',
}: {
  leadId: string;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function handle() {
    setError(null);
    startTransition(async () => {
      const r = await enrichLeadById(leadId);
      if (!r.ok) {
        setError(r.error ?? 'Enrichment failed');
        return;
      }
      setDone(true);
      // Refresh to pick up the new snapshot
      window.location.reload();
    });
  }

  if (done) {
    return <p className="text-good-ink text-xs">✓ Enriched — refreshing…</p>;
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={handle}
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground text-sm transition hover:bg-primary/90 disabled:opacity-60"
      >
        {pending ? 'Appraising… (~25s)' : label}
      </button>
      {error && <p className="text-bad-ink text-xs">{error}</p>}
    </div>
  );
}
