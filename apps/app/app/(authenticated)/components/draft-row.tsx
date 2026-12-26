'use client';

import { setTodo } from '@/app/actions/founder-actions/set-todos';
import { mailtoUrl } from '@/lib/deal-email-view';
import type { Draft, Piece } from '@/lib/drafts';
import { readablePhone } from '@/lib/seller-people';
import { cn } from '@repo/design-system/lib/utils';
import { MailIcon, PhoneIcon } from 'lucide-react';
import { type ReactNode, useRef } from 'react';
import { CopyButton } from './copy-button';
import { decider, focusCard, useMoved } from './decide';
import { FoldRow } from './fold-row';
import { glide } from './glide';
import { OutsideLink } from './outside-link';
import { Panel } from './page-frame';
import { EDGE_BUTTON, QUIET_BUTTON, buttonStyle } from './seller/button-style';

/**
 * The words the app has drafted, to copy and post, or to open in an email.
 * The app never posts or sends any of them, so the last button says what a
 * person did: "I have posted it".
 */

export type DraftStatus = 'open' | 'completed' | 'dismissed';

export type DraftItem = {
  id: string;
  title: string;
  /** "Yesterday". For a finished one: "Posted yesterday". */
  when: string;
  /** Someone needs to look now. */
  urgent: boolean;
  status: DraftStatus;
  draft: Draft;
  /** "Not before 20 Jan: …". It cannot be ticked off as posted until then. */
  notBefore: string | null;
  /** What it says when it holds no words of its own. */
  about: ReactNode;
};

const decide = decider<DraftStatus>(setTodo, {
  open: 'Back on the list.',
  completed: 'Ticked off.',
  dismissed: 'Taken off the list.',
});

const DONE: Record<Draft['kind'], string> = {
  post: 'I have posted it',
  email: 'I have sent it',
  idea: 'Done with it',
  other: 'Done',
};

/** Rows in a card. A finished one leaves, and Undo brings it back. */
export function DraftRows({
  items,
  here = 'open',
  empty,
}: {
  items: DraftItem[];
  /** What this is a list of. */
  here?: DraftStatus;
  empty: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { at, put, onSaved } = useMoved<DraftStatus>(items);
  const left = items.filter((item) => at(item) === here);

  const onDecide = (item: DraftItem, to: DraftStatus) => {
    const index = left.indexOf(item);
    let first = true;
    decide(
      item,
      to,
      (where) => {
        glide(root.current, () => put(item.id, where));
        if (first) {
          focusCard(root.current, index);
        }
        first = false;
      },
      () => onSaved(item.id)
    );
  };

  if (left.length === 0) {
    return empty;
  }
  return (
    <div ref={root} className="relative [overflow-anchor:none]">
      <Panel flush>
        <ul>
          {left.map((item) => (
            <li
              key={item.id}
              data-card={item.id}
              data-tour="row"
              className="border-t bg-card first:border-t-0"
            >
              <FoldRow
                id={item.id}
                title={item.title}
                status={item.urgent ? `Urgent. ${item.when}` : item.when}
                look={item.urgent}
              >
                <DraftWords item={item} />
                <div className="mt-5 flex flex-wrap gap-2">
                  <DraftButtons item={item} here={here} onDecide={onDecide} />
                </div>
              </FoldRow>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function DraftButtons({
  item,
  here,
  onDecide,
}: {
  item: DraftItem;
  here: DraftStatus;
  onDecide: (item: DraftItem, to: DraftStatus) => void;
}) {
  const { email, kind } = item.draft;
  const wide = 'sm:flex-none sm:px-5';
  if (here !== 'open') {
    return (
      <button
        type="button"
        onClick={() => onDecide(item, 'open')}
        className={cn(buttonStyle(false), wide)}
      >
        Put it back on the list
      </button>
    );
  }
  return (
    <>
      {email && (
        <a href={mailtoUrl(email)} className={cn(buttonStyle(true), wide)}>
          <MailIcon aria-hidden className="size-[1.125rem] shrink-0" />
          Open as an email
        </a>
      )}
      <button
        type="button"
        disabled={item.notBefore !== null}
        onClick={() => onDecide(item, 'completed')}
        className={cn(buttonStyle(!email), wide)}
      >
        {DONE[kind]}
      </button>
      <button
        type="button"
        onClick={() => onDecide(item, 'dismissed')}
        className={cn(buttonStyle(false), wide)}
      >
        {kind === 'other' ? 'Not needed' : 'Not this one'}
      </button>
    </>
  );
}

function DraftWords({ item }: { item: DraftItem }) {
  const { pieces, instead, firm, checks, email } = item.draft;
  const website = firm.url && /^https?:/.test(firm.url) ? firm.url : null;
  return (
    <div className="flex flex-col gap-4">
      {item.notBefore && (
        <p className="rounded-xl bg-warn-tint px-4 py-3 text-warn-ink">
          {item.notBefore}
        </p>
      )}
      {checks.length > 0 && (
        <div className="rounded-xl bg-warn-tint px-4 py-3 text-warn-ink">
          <p className="font-semibold">Check before it goes out</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {checks.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {(firm.phone || website || (email && !email.to)) && (
        <div className="-mx-2 flex flex-wrap items-center gap-x-1">
          {firm.phone && (
            <a href={`tel:${firm.phone}`} className={QUIET_BUTTON}>
              <PhoneIcon aria-hidden className="size-4" />
              {readablePhone(firm.phone)}
            </a>
          )}
          {website && <OutsideLink href={website}>Their website</OutsideLink>}
          {email && !email.to && (
            <p className="px-2 text-muted-foreground">
              We have no email address for them.
            </p>
          )}
        </div>
      )}
      {pieces.length === 0 && item.about}
      {pieces.map((p) => (
        <Words key={p.label} piece={p} />
      ))}
      {instead && (
        <details data-fold className="group/instead">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-semibold text-link [&::-webkit-details-marker]:hidden">
            <span className="group-open/instead:hidden">
              Or send a LinkedIn message
            </span>
            <span className="hidden group-open/instead:inline">
              Hide the LinkedIn message
            </span>
          </summary>
          <Words piece={instead} />
        </details>
      )}
    </div>
  );
}

/** One thing to copy: what it is, the words, and Copy beside it. */
function Words({ piece: { label, text, hint } }: { piece: Piece }) {
  return (
    <div className="rounded-xl bg-well py-1.5 pr-2 pl-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="min-w-0 text-muted-foreground text-sm">
          {label}
          {hint && `: ${hint}`}
        </p>
        <CopyButton text={text} label="Copy" className={EDGE_BUTTON} />
      </div>
      <p className="max-w-[38rem] whitespace-pre-line pr-2 pb-3 text-base leading-relaxed [overflow-wrap:anywhere]">
        {text}
      </p>
    </div>
  );
}
