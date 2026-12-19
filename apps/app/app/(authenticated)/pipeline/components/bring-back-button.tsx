'use client';

import { bringBack } from '@/app/actions/deals/plan';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/** Puts a parked ("Not now") seller back on the board, at Talking. */
export function BringBackButton({ dealId }: { dealId: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          await bringBack(dealId);
          router.refresh();
        })
      }
      className="rounded-md border px-3 py-1 font-medium text-xs hover:bg-accent disabled:opacity-50"
    >
      {isPending ? 'Moving…' : '↩ Back on the board'}
    </button>
  );
}
