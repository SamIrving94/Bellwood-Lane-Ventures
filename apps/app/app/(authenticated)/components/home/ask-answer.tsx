'use client';

import { type AskResult, runAskProposal } from '@/app/actions/ask/ask';
import type { Proposal } from '@/lib/ask/plan';
import { CheckIcon, ChevronRightIcon, Loader2Icon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { buttonStyle } from '../seller/button-style';
import { AskPicture } from './ask-pictures';

/** What Ask Kept says back: words, a picture, sellers to open, changes to OK. */

/** The small mark beside everything Kept says. */
export const KeptMark = () => (
  <span
    aria-hidden
    className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-sidebar font-bold text-sidebar-accent-foreground text-sm leading-none tracking-tight"
  >
    k<span className="text-wax">.</span>
  </span>
);

export function KeptAnswer({ answer }: { answer: AskResult }) {
  return (
    <div className="flex animate-rise flex-col gap-2">
      <div className="flex gap-2">
        <KeptMark />
        <p className="max-w-[88%] rounded-2xl rounded-tl-md border bg-card px-4 py-2.5 text-base">
          {answer.reply}
        </p>
      </div>
      {answer.picture && <AskPicture view={answer.picture} />}
      {answer.cards.length > 0 && (
        <ul className="ml-9 flex flex-col gap-1.5">
          {answer.cards.map((c) => (
            <li key={c.id}>
              <Link
                href={`/deals/${c.id}`}
                className="flex min-h-14 items-center gap-3 rounded-xl border bg-card px-4 py-2.5 hover:bg-accent/50 active:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">
                    {c.name}
                  </span>
                  <span className="block truncate text-muted-foreground text-sm">
                    {c.stageName}
                    {c.next ? ` · ${c.next}` : ' · no next step'}
                  </span>
                </span>
                <ChevronRightIcon
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {answer.open && !answer.open.now && (
        <Link
          href={answer.open.path}
          className={`${buttonStyle(false)} ml-9 w-fit px-4`}
        >
          Open {answer.open.name}
          <ChevronRightIcon aria-hidden className="size-4" />
        </Link>
      )}
      {answer.proposals.length > 0 && (
        <div className="ml-9 flex flex-col gap-2">
          {answer.proposals.map((p) => (
            <ProposalButton
              key={`${p.type}-${p.dealId}-${p.label}`}
              proposal={p}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProposalButton({ proposal }: { proposal: Proposal }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>(
    'idle'
  );
  const [note, setNote] = useState<string | null>(null);
  const router = useRouter();

  const run = async () => {
    setState('busy');
    const { label: _label, ...payload } = proposal;
    const result = await runAskProposal(payload).catch(() => ({
      ok: false as const,
      error: 'That did not work.',
    }));
    if (result.ok) {
      setState('done');
      setNote(result.done);
      if ('vibrate' in navigator) {
        navigator.vibrate?.(15);
      }
      router.refresh();
    } else {
      setState('error');
      setNote(result.error);
    }
  };

  if (state === 'done') {
    return (
      <p className="flex animate-rise items-center gap-2 rounded-xl bg-good-soft px-4 py-3 text-base text-good-ink">
        <CheckIcon aria-hidden className="size-4 shrink-0" />
        {note}
      </p>
    );
  }
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-base">{proposal.label}</p>
      {state === 'error' && (
        <p role="alert" className="mt-1 text-bad-ink text-sm">
          {note}
        </p>
      )}
      <button
        type="button"
        onClick={run}
        disabled={state === 'busy'}
        className={`${buttonStyle(true)} mt-3 px-5`}
      >
        {state === 'busy' ? (
          <Loader2Icon aria-hidden className="size-[1.125rem] animate-spin" />
        ) : (
          <CheckIcon aria-hidden className="size-[1.125rem]" />
        )}
        {state === 'error' ? 'Try again' : 'Do it'}
      </button>
    </div>
  );
}
