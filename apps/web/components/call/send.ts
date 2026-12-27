'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

const NO_ANSWER =
  'That did not go through. Please check your internet and try again.';

/** One tap, one request, and the page read again so it shows what is true. */
export function useSend(url: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const send = async (body: Record<string, string>): Promise<boolean> => {
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const answer = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setProblem(answer?.error ?? NO_ANSWER);
      }
      router.refresh();
      return res.ok;
    } catch {
      setProblem(NO_ANSWER);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, send };
}
