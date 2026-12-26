'use client';

import type { MarketingViewer } from '@/lib/marketing-access';
import { shortDay } from '@/lib/uk-time';
import { cn } from '@repo/design-system/lib/utils';
import { useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { TextField } from '../../components/form';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import {
  QUIET_BUTTON,
  buttonStyle,
} from '../../components/seller/button-style';
import { grantMarketingAccess, revokeMarketingAccess } from './actions';

/** Has this person made their account yet? Null when nobody could say. */
export type SignUpState = 'ready' | 'unverified' | 'none';

const HOW_FAR: Record<SignUpState, { words: string; look?: boolean }> = {
  ready: { words: 'They can open the report.' },
  unverified: {
    words: 'They signed up, but have not confirmed this email yet.',
    look: true,
  },
  none: { words: 'They have not signed up yet.', look: true },
};

const added = (iso: string) => {
  const day = new Date(iso);
  return Number.isNaN(day.getTime()) ? null : `Added on ${shortDay(day)}.`;
};

export function AccessForm({
  initial,
  signUps,
}: {
  initial: MarketingViewer[];
  signUps: Record<string, SignUpState> | null;
}) {
  const [viewers, setViewers] = useState(initial);
  const [email, setEmail] = useState('');
  const confirm = useConfirm();
  const { busy, save } = useSave();

  const remove = async (who: string) => {
    const yes = await confirm({
      title: `Take away access for ${who}?`,
      hint: 'They can no longer open the report. It works straight away.',
      yes: 'Take it away',
      no: 'Keep it',
    });
    if (yes) {
      save(() => revokeMarketingAccess(who), {
        say: 'They can no longer open the report.',
        after: (r) => setViewers(r.viewers),
      });
    }
  };

  return (
    <Panel flush>
      {viewers.length > 0 && (
        <ul>
          {viewers.map((v) => {
            const far = signUps?.[v.email] && HOW_FAR[signUps[v.email]];
            return (
              <li
                key={v.email}
                className="flex min-h-[4.25rem] items-center gap-3 border-t py-3 pr-3 pl-5 first:border-t-0"
              >
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <p className="font-semibold text-base leading-snug">
                    {v.email}
                  </p>
                  <p
                    className={cn(
                      'text-sm',
                      far && far.look
                        ? 'font-medium text-warn-ink'
                        : 'text-muted-foreground'
                    )}
                  >
                    {far ? far.words : added(v.addedAt)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(v.email)}
                  className={QUIET_BUTTON}
                >
                  Remove
                  <span className="sr-only"> {v.email}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className={cn(
          'flex flex-wrap items-end gap-3 p-5',
          viewers.length > 0 && 'border-t'
        )}
        onSubmit={(e) => {
          e.preventDefault();
          save(() => grantMarketingAccess(email), {
            say: 'Added. Now invite that email (step 2 below).',
            after: (r) => {
              setViewers(r.viewers);
              setEmail('');
            },
          });
        }}
      >
        <TextField
          label={viewers.length > 0 ? 'Add someone else' : 'Their email'}
          type="email"
          inputMode="email"
          autoComplete="off"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-w-[min(100%,14rem)] flex-1"
        />
        <button
          type="submit"
          disabled={busy || !email.trim()}
          className={cn(buttonStyle(true), 'flex-none px-5')}
        >
          {busy ? 'Saving…' : 'Give access'}
        </button>
      </form>
    </Panel>
  );
}
