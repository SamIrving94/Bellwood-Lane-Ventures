import { type ThreadRowInput, toThreadItems } from '@/lib/inbox-thread';
import {
  type DeliveryStatus,
  deliveryLabel,
  isDeliveryProblem,
} from '@repo/email/delivery';
import { ChevronDownIcon } from 'lucide-react';
import Link from 'next/link';

/**
 * One person's emails as a chat: theirs on the left, ours on the right, only
 * the words written that time. Our set emails fold to one line and quoted
 * history sits behind a tap (lib/inbox-thread.ts says which is which).
 * No data loading here, so it can be drawn with made-up rows.
 */

export type ConversationMessage = ThreadRowInput & {
  createdAt: Date;
  deliveryStatus: DeliveryStatus | null;
  deliveryDetail: string | null;
  attachmentCount: number;
};

export type ConversationPerson = {
  address: string;
  name: string | null;
  /** The property the conversation is about. */
  property: string | null;
  dealId: string | null;
  quoteRequestId: string | null;
};

const when = (d: Date) =>
  d.toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/**
 * Who you are talking to. Stays at the top while the emails scroll, since the
 * page opens at the newest one.
 */
export function PersonBar({ person }: { person: ConversationPerson }) {
  return (
    <div className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background px-4 py-3 md:px-6">
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-bold text-lg">
          {person.name ?? person.address}
        </h1>
        {person.property && (
          <p className="truncate text-muted-foreground text-sm">
            {person.property}
          </p>
        )}
      </div>
      {person.dealId && (
        <Link
          className="inline-flex min-h-11 shrink-0 items-center rounded-lg border bg-card px-4 font-medium text-sm hover:bg-accent"
          href={`/deals/${person.dealId}`}
        >
          Open the card
        </Link>
      )}
    </div>
  );
}

/** The rest of what we know, at the start of the conversation. */
export function PersonDetails({ person }: { person: ConversationPerson }) {
  if (!person.name && !person.quoteRequestId) {
    return null;
  }
  return (
    <p className="break-words text-muted-foreground text-sm">
      {person.name && person.address}
      {person.name && person.quoteRequestId && ' · '}
      {person.quoteRequestId && (
        <Link className="underline" href={`/quotes/${person.quoteRequestId}`}>
          Open the quote
        </Link>
      )}
    </p>
  );
}

function Fold({ label, body }: { label: string; body: string }) {
  return (
    <details className="group -mb-2">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-muted-foreground text-sm [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon className="h-4 w-4 transition-transform group-open:rotate-180" />
        {label}
      </summary>
      <p className="mb-2 whitespace-pre-wrap break-words border-l-2 pl-3 text-muted-foreground text-sm">
        {body}
      </p>
    </details>
  );
}

const NO_WORDING = 'We did not keep a copy of the words in this email.';

export function Conversation({
  messages,
}: {
  messages: ConversationMessage[];
}) {
  const last = messages.at(-1);
  return (
    <div className="space-y-4">
      <ol className="space-y-4">
        {toThreadItems(messages).map(({ row: m, text, full, ...item }) => {
          const inbound = m.direction === 'inbound';
          return (
            <li
              className={`flex flex-col ${inbound ? 'items-start' : 'items-end'}`}
              key={m.id}
            >
              <p className="mb-1 px-1 text-muted-foreground text-xs">
                {inbound ? 'They wrote' : 'We sent'} · {when(m.createdAt)}
              </p>
              <div
                className={`max-w-[88%] rounded-2xl border px-4 py-3 md:max-w-xl ${
                  inbound
                    ? 'rounded-bl-sm border-primary/40 bg-card'
                    : 'rounded-br-sm bg-muted/60'
                }`}
              >
                {item.subject && (
                  <p className="break-words font-semibold text-sm">
                    {item.subject}
                  </p>
                )}
                {/* Text only. Inbound HTML is untrusted and is never rendered. */}
                {item.folded && text ? (
                  <Fold body={text} label="Read this email" />
                ) : (
                  <p className="whitespace-pre-wrap break-words text-base leading-relaxed">
                    {text ?? NO_WORDING}
                  </p>
                )}
                {full && !item.folded && (
                  <Fold body={full} label="Show the whole email" />
                )}
                {m.attachmentCount > 0 && (
                  <p className="mt-2 text-sm">
                    📎 {m.attachmentCount} attachment
                    {m.attachmentCount === 1 ? '' : 's'}. Open the email in
                    Gmail to see {m.attachmentCount === 1 ? 'it' : 'them'}.
                  </p>
                )}
              </div>
              {!inbound && m.deliveryStatus && (
                <p
                  className={`mt-1 px-1 text-xs ${
                    isDeliveryProblem(m.deliveryStatus)
                      ? 'font-medium text-destructive'
                      : 'text-muted-foreground'
                  }`}
                >
                  {deliveryLabel(m.deliveryStatus)}
                  {m.deliveryDetail ? `. ${m.deliveryDetail}` : ''}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {/* Only what this page can know: a call or a Gmail reply is not here. */}
      {last?.direction === 'inbound' && (
        <p className="rounded-lg border border-amber-300 bg-amber-100 px-4 py-3 font-medium text-amber-900 text-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
          They wrote last. No answer sent from here since.
        </p>
      )}
    </div>
  );
}
