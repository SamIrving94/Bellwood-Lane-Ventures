'use client';

import {
  acceptQuote,
  convertQuoteToDeal,
  declineQuote,
  postNote,
} from '@/app/actions/quotes/update';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

type Props = {
  quoteRequestId: string;
  hasOffer: boolean;
  status: string;
};

export function QuoteActions({ quoteRequestId, hasOffer, status }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<void>) =>
    startTransition(async () => {
      setError(null);
      try {
        await fn();
        router.refresh();
      } catch (err) {
        setError((err as Error).message ?? 'Action failed');
      }
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isPending || !hasOffer || status === 'accepted'}
          onClick={() => run(() => acceptQuote(quoteRequestId))}
          className="rounded-full bg-primary px-5 py-2 font-medium text-primary-foreground text-sm transition hover:bg-primary/90 disabled:opacity-50"
        >
          Mark accepted
        </button>
        {status === 'accepted' && (
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                try {
                  const deal = await convertQuoteToDeal(quoteRequestId);
                  router.push(`/deals/${deal.id}`);
                } catch (err) {
                  setError((err as Error).message ?? 'Conversion failed');
                }
              })
            }
            className="rounded-full bg-primary px-5 py-2 font-medium text-primary-foreground text-sm transition hover:bg-primary/90 disabled:opacity-50"
          >
            {isPending ? 'Converting…' : 'Convert to deal → pipeline'}
          </button>
        )}
        <button
          type="button"
          disabled={isPending || status === 'declined'}
          onClick={() => run(() => declineQuote(quoteRequestId))}
          className="rounded-full border border-bad-line bg-bad-soft px-5 py-2 font-medium text-bad-ink text-sm transition hover:bg-bad-tint disabled:opacity-50"
        >
          Decline
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setNoteOpen((v) => !v)}
          className="rounded-full border border-border px-5 py-2 text-sm transition hover:border-muted-foreground/40 disabled:opacity-50"
        >
          {noteOpen ? 'Cancel note' : 'Add note + email chain'}
        </button>
      </div>

      {noteOpen && (
        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="What should the seller, agent, and team know?"
            className="w-full resize-none rounded-lg border border-border bg-card p-3 text-sm focus:border-warn focus:outline-none"
            rows={3}
          />
          <div className="mt-3 flex items-center justify-between">
            <p className="text-muted-foreground text-xs">
              Goes to seller email, linked agent (if any), and Anthony.
            </p>
            <button
              type="button"
              disabled={isPending || noteText.trim().length === 0}
              onClick={() =>
                run(async () => {
                  await postNote(quoteRequestId, noteText.trim());
                  setNoteText('');
                  setNoteOpen(false);
                })
              }
              className="rounded-full bg-primary px-5 py-2 font-medium text-primary-foreground text-sm transition hover:bg-primary/90 disabled:opacity-50"
            >
              {isPending ? 'Sending...' : 'Send to chain'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-bad-soft p-3 text-bad-ink text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
