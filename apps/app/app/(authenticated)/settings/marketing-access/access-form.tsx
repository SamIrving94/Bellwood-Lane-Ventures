'use client';

import type { MarketingViewer } from '@/lib/marketing-access';
import { Button } from '@repo/design-system/components/ui/button';
import { Input } from '@repo/design-system/components/ui/input';
import { Label } from '@repo/design-system/components/ui/label';
import { useState, useTransition } from 'react';
import { grantMarketingAccess, revokeMarketingAccess } from './actions';

/** Has this person made their account yet? Null when Clerk could not say. */
export type SignUpState = 'ready' | 'unverified' | 'none';

type Props = {
  initial: MarketingViewer[];
  signUps: Record<string, SignUpState> | null;
};

const SIGN_UP_TEXT: Record<SignUpState, { text: string; tone: string }> = {
  ready: {
    text: 'Signed up. Can open the report.',
    tone: 'text-emerald-700 dark:text-emerald-300',
  },
  unverified: {
    text: 'Signed up, but has not confirmed this email yet.',
    tone: 'text-amber-700 dark:text-amber-300',
  },
  none: {
    text: 'Not signed up yet.',
    tone: 'text-muted-foreground',
  },
};

const formatAdded = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
};

export function AccessForm({ initial, signUps }: Props) {
  const [viewers, setViewers] = useState(initial);
  const [email, setEmail] = useState('');
  const [busy, startBusy] = useTransition();
  const [status, setStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'saved'; text: string }
    | { kind: 'error'; text: string }
  >({ kind: 'idle' });

  const add = () => {
    startBusy(async () => {
      const result = await grantMarketingAccess(email);
      if (!result.ok) {
        setStatus({ kind: 'error', text: result.error });
        return;
      }
      setViewers(result.viewers);
      setEmail('');
      setStatus({
        kind: 'saved',
        text: 'Added. Now invite that email in Clerk (step 2 below).',
      });
    });
  };

  const remove = (target: string) => {
    startBusy(async () => {
      const result = await revokeMarketingAccess(target);
      if (!result.ok) {
        setStatus({ kind: 'error', text: result.error });
        return;
      }
      setViewers(result.viewers);
      setStatus({
        kind: 'saved',
        text: `Removed ${target}. They can no longer open the report.`,
      });
    });
  };

  return (
    <div className="space-y-5">
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Label htmlFor="marketing-email">Their email address</Label>
        <div className="flex flex-wrap items-center gap-3">
          <Input
            id="marketing-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            placeholder="ben@…"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="max-w-sm"
          />
          <Button type="submit" disabled={busy || !email.trim()}>
            {busy ? 'Saving…' : 'Give access'}
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">
          Use the email you will invite in Clerk. It must match exactly.
        </p>
      </form>

      {status.kind === 'saved' && (
        <p className="text-emerald-700 text-sm dark:text-emerald-300">
          {status.text}
        </p>
      )}
      {status.kind === 'error' && (
        <p className="text-red-700 text-sm dark:text-red-300">{status.text}</p>
      )}

      {viewers.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-muted-foreground text-sm">
          Nobody has marketing access.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {viewers.map((v) => {
            const added = formatAdded(v.addedAt);
            // Only what this page load knew: a person added a moment ago
            // has no state yet, so say nothing rather than "not signed up".
            const state = signUps?.[v.email];
            return (
              <li
                key={v.email}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-sm">{v.email}</p>
                  <p className="text-xs">
                    {state && (
                      <span className={SIGN_UP_TEXT[state].tone}>
                        {SIGN_UP_TEXT[state].text}
                      </span>
                    )}
                    {added && (
                      <span className="text-muted-foreground">
                        {state ? ' · ' : ''}Added {added}
                      </span>
                    )}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => remove(v.email)}
                >
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
