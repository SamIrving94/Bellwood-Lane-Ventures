import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { isDeliveryProblem } from '@repo/email/delivery';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../components/header';
import { type Thread, ThreadRow } from './thread-row';

export const metadata: Metadata = {
  title: 'Inbox — Kept',
  description:
    'Every email we sent and every reply, one conversation per person',
};

/** How far back the list looks. Plenty for a two-founder desk; raise if it bites. */
const RECENT_MESSAGES = 1000;

/**
 * Names for the list, from the card or quote each person's emails are linked
 * to. One query each, however long the list.
 */
async function loadNames(threads: Thread[]): Promise<void> {
  const ids = (key: 'dealId' | 'quoteRequestId') =>
    threads.map((t) => t.latest[key]).filter((id): id is string => id !== null);
  const [deals, quotes] = await Promise.all([
    database.deal.findMany({
      where: { id: { in: ids('dealId') } },
      select: { id: true, sellerName: true },
    }),
    database.quoteRequest.findMany({
      where: { id: { in: ids('quoteRequestId') } },
      select: { id: true, contactName: true },
    }),
  ]);
  const names = new Map<string, string | null>([
    ...quotes.map((q) => [q.id, q.contactName] as const),
    ...deals.map((d) => [d.id, d.sellerName] as const),
  ]);
  for (const t of threads) {
    t.name =
      names.get(t.latest.dealId ?? '')?.trim() ||
      names.get(t.latest.quoteRequestId ?? '')?.trim() ||
      null;
  }
}

const InboxPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  const messages = await database.emailMessage.findMany({
    orderBy: { createdAt: 'desc' },
    take: RECENT_MESSAGES,
    select: {
      counterparty: true,
      direction: true,
      subject: true,
      textBody: true,
      sentBy: true,
      readAt: true,
      deliveryStatus: true,
      createdAt: true,
      dealId: true,
      quoteRequestId: true,
    },
  });

  // One row per person: their newest message (rows arrive newest first),
  // plus counts.
  const threads = new Map<string, Thread>();
  for (const m of messages) {
    const t = threads.get(m.counterparty) ?? {
      counterparty: m.counterparty,
      name: null,
      latest: m,
      total: 0,
      unread: 0,
      hasInbound: false,
      undelivered: false,
    };
    t.total += 1;
    if (m.deliveryStatus && isDeliveryProblem(m.deliveryStatus)) {
      t.undelivered = true;
    }
    if (m.direction === 'inbound') {
      t.hasInbound = true;
      if (!m.readAt) {
        t.unread += 1;
      }
    }
    threads.set(m.counterparty, t);
  }

  const all = [...threads.values()];
  await loadNames(all);
  const replied = all.filter((t) => t.hasInbound);
  const sentOnly = all.filter((t) => !t.hasInbound);
  const unreadTotal = all.reduce((n, t) => n + t.unread, 0);

  return (
    <>
      <Header page="Inbox" pages={[]} />
      <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
        <div>
          <h1 className="font-bold text-xl">Inbox</h1>
          <p className="text-muted-foreground text-sm">
            Every email we sent and every reply. One conversation per person.
            {unreadTotal > 0 ? ` ${unreadTotal} unread.` : ''}
          </p>
        </div>

        {all.length === 0 && (
          <div className="rounded-lg border bg-card p-8 text-center">
            <p className="text-muted-foreground">
              Nothing here yet. Emails appear as soon as the app sends one.
              Replies appear once inbound mail is connected.
            </p>
          </div>
        )}

        {replied.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-medium text-muted-foreground text-sm uppercase tracking-wide">
              Conversations ({replied.length})
            </h2>
            {replied.map((t) => (
              <ThreadRow key={t.counterparty} thread={t} />
            ))}
          </div>
        )}

        {sentOnly.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-medium text-muted-foreground text-sm uppercase tracking-wide">
              Sent, no reply yet ({sentOnly.length})
            </h2>
            {sentOnly.map((t) => (
              <ThreadRow key={t.counterparty} thread={t} />
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default InboxPage;
