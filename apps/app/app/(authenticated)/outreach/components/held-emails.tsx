'use client';

import { draftHoldInGmail } from '@/app/actions/google';
import {
  sendHeldEmail,
  setHeldEmail,
} from '@/app/actions/outreach/held-emails';
import { cn } from '@repo/design-system/lib/utils';
import { useRef, useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { decider, focusCard, useMoved } from '../../components/decide';
import { FoldRow } from '../../components/fold-row';
import { AreaField } from '../../components/form';
import { glide } from '../../components/glide';
import { Panel } from '../../components/page-frame';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';

/**
 * Emails to sellers that the app has written. Each is read, changed if need
 * be, and sent by a person: nothing here leaves on its own.
 */

type Status = 'held' | 'rejected' | 'gone';

export type HeldEmail = {
  id: string;
  status: Status;
  name: string;
  to: string | null;
  subject: string;
  words: string;
  when: string;
  /** What the app makes of it. */
  note: string | null;
};

const decide = decider<Status>(
  (id, to) => setHeldEmail(id, to === 'held' ? 'held' : 'rejected'),
  {
    held: 'Back on the list.',
    rejected: (name) =>
      `The email to ${name} is off the list. It was not sent.`,
    gone: 'Done.',
  }
);

export function HeldEmails({
  emails,
  gmail,
}: {
  emails: HeldEmail[];
  /** The Kept Google account is connected. */
  gmail: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { at, put, onSaved } = useMoved<Status>(emails);
  const left = emails.filter((e) => at(e) === 'held');

  const leave = (email: HeldEmail, to: Status | null) => {
    const index = left.indexOf(email);
    glide(root.current, () => put(email.id, to));
    focusCard(root.current, index);
  };

  return (
    <div ref={root} className="relative [overflow-anchor:none]">
      {left.length > 0 && (
        <Panel flush>
          <ul>
            {left.map((email) => (
              <li
                key={email.id}
                data-card={email.id}
                className="border-t bg-card first:border-t-0"
              >
                <FoldRow
                  id={email.id}
                  title={`Email to ${email.name}`}
                  status={email.when}
                >
                  <Email
                    email={email}
                    gmail={gmail}
                    onGone={() => leave(email, 'gone')}
                    onDrop={() =>
                      decide(
                        email,
                        'rejected',
                        (to) => leave(email, to),
                        () => onSaved(email.id)
                      )
                    }
                  />
                </FoldRow>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {left.length === 0 && (
        <p className="text-muted-foreground">All dealt with.</p>
      )}
    </div>
  );
}

function Email({
  email,
  gmail,
  onGone,
  onDrop,
}: {
  email: HeldEmail;
  gmail: boolean;
  onGone: () => void;
  onDrop: () => void;
}) {
  const [words, setWords] = useState(email.words);
  const { busy, save } = useSave();
  const confirm = useConfirm();
  const wide = 'sm:flex-none sm:px-5';

  const send = async () => {
    const sure = await confirm({
      title: `Send this to ${email.name}?`,
      hint: `It goes to ${email.to} now. An email cannot be called back.`,
      yes: 'Send it',
    });
    if (sure) {
      save(() => sendHeldEmail(email.id, words), {
        say: `Sent to ${email.name}.`,
        after: onGone,
      });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {email.note && (
        <p className="rounded-xl bg-well px-4 py-3">{email.note}</p>
      )}
      <p className="text-muted-foreground [overflow-wrap:anywhere]">
        {email.to
          ? `To ${email.to}`
          : 'We have no email address for them, so it cannot be sent from here.'}
      </p>
      <p className="font-semibold">{email.subject}</p>
      <AreaField
        label="The email"
        rows={8}
        value={words}
        onChange={(e) => setWords(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !email.to || !words.trim()}
          onClick={send}
          className={cn(buttonStyle(true), wide)}
        >
          {busy ? 'Working…' : 'Send it'}
        </button>
        {gmail && email.to && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              save(() => draftHoldInGmail(email.id, words), {
                say: 'In your Gmail drafts. Not sent yet.',
                after: onGone,
              })
            }
            className={cn(buttonStyle(false), wide)}
          >
            Put it in Gmail drafts
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onDrop}
          className={cn(buttonStyle(false), wide)}
        >
          Do not send it
        </button>
      </div>
    </div>
  );
}
