import { previewLine } from '@/lib/inbox-thread';
import Link from 'next/link';

export type Thread = {
  counterparty: string;
  /** From the card or quote the emails are linked to. */
  name: string | null;
  latest: {
    direction: 'inbound' | 'outbound';
    subject: string;
    textBody: string | null;
    sentBy: string | null;
    createdAt: Date;
    dealId: string | null;
    quoteRequestId: string | null;
  };
  total: number;
  unread: number;
  hasInbound: boolean;
  /** An email to this person bounced, failed or was marked as spam. */
  undelivered: boolean;
};

const when = (d: Date) =>
  d.toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/**
 * One person in the Inbox: their name and what was last said. A set email
 * of ours shows its subject, since its opening words are always the same.
 */
export const ThreadRow = ({ thread: t }: { thread: Thread }) => {
  const inbound = t.latest.direction === 'inbound';
  const typed = inbound || t.latest.sentBy !== null;
  const said = (typed && previewLine(t.latest.textBody)) || t.latest.subject;
  return (
    <Link
      className="block space-y-1 rounded-lg border bg-card p-4 hover:bg-accent"
      href={`/inbox/${encodeURIComponent(t.counterparty)}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p
          className={`min-w-0 truncate text-base ${t.unread > 0 ? 'font-bold' : 'font-medium'}`}
        >
          {t.name ?? t.counterparty}
        </p>
        <p className="shrink-0 text-muted-foreground text-xs">
          {when(t.latest.createdAt)}
        </p>
      </div>
      <p className="line-clamp-2 break-words text-sm">
        <span className="text-muted-foreground">
          {inbound ? 'They wrote: ' : 'We sent: '}
        </span>
        {said}
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-xs">
        {t.unread > 0 && (
          <span className="rounded-full bg-primary px-2 py-0.5 text-primary-foreground">
            {t.unread} new
          </span>
        )}
        {inbound && (
          <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
            They wrote last
          </span>
        )}
        {t.undelivered && (
          <span className="font-medium text-destructive">Not delivered</span>
        )}
        <span>
          {t.total} email{t.total === 1 ? '' : 's'}
        </span>
        {t.name && <span className="min-w-0 truncate">{t.counterparty}</span>}
      </div>
    </Link>
  );
};
