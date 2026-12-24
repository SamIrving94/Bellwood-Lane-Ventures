import { database } from '@repo/database';
import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import { replySubject } from '@repo/email/addresses';
import { getGoogleStatus } from '@repo/google';
import { smsConfigured, ukMobileE164 } from '@repo/sms';
import type { NeedCard } from './needs-you';
import { NEED_CARD, cardFinder, toNeedCard } from './needs-you-queries';
import { type Agent, factsLine, loadPeople } from './seller-cards';
import type { SellerPerson } from './seller-people';
import {
  type AppEmailRow,
  type GmailRow,
  type Names,
  THREAD_LOGS,
  type TextRow,
  type ThreadItem,
  appEmail,
  gmailMessage,
  lastWayIn,
  logItem,
  textMessage,
  withoutCopies,
} from './seller-thread-items';
import { loadStaffNames } from './staff-names';

/**
 * Everything between us and one seller. Texts, emails and calls live in
 * different tables because they arrive by different roads; the rules for
 * joining them are in seller-thread-items.ts.
 *
 * A conversation belongs here when it is filed on this card, or when it is
 * with this seller's own number or email. An agent's address never pulls
 * mail in: they write to us about other people's homes too.
 */

/** Per source, newest first. Years of messages with one seller. */
const MOST = 300;

export type SellerThread = {
  card: NeedCard;
  person: SellerPerson;
  agent: Agent | null;
  items: ThreadItem[];
  /** False when a source could not be read: say so, never show a gap. */
  complete: boolean;
  text: {
    /** We can text them now. */
    ready: boolean;
    /** They said STOP. */
    stopped: boolean;
    /** The conversation a text goes to: the number they last used. */
    threadId: string | null;
    mode: string | null;
    /** Why the assistant handed over, in its own words. */
    reason: string | null;
    /** What it gathered, in the seller's words. */
    facts: Record<string, string | null>;
  };
  /** The next email's subject. A first one can be changed; a reply cannot. */
  subject: { text: string; first: boolean };
  /** Their latest emails' ids, oldest first, so ours lands in the same
   * conversation in their mail app. */
  replyIds: string[];
  /** How they last wrote, so a reply starts the same way. */
  wroteBy: 'text' | 'email' | null;
  /** Emails nobody has opened yet. Opening the thread is reading them. */
  unread: string[];
};

const TEXT = {
  id: true,
  direction: true,
  author: true,
  userId: true,
  body: true,
  status: true,
  error: true,
  createdAt: true,
} as const;

const APP_EMAIL = {
  id: true,
  messageId: true,
  direction: true,
  counterparty: true,
  subject: true,
  textBody: true,
  sentBy: true,
  readAt: true,
  deliveryStatus: true,
  deliveryDetail: true,
  attachmentCount: true,
  createdAt: true,
} as const;

const GMAIL = {
  id: true,
  messageId: true,
  gmailThreadId: true,
  mailbox: true,
  direction: true,
  fromEmail: true,
  fromName: true,
  toEmails: true,
  ccEmails: true,
  subject: true,
  bodyText: true,
  replyText: true,
  sentAt: true,
  attachments: true,
} as const;

/** What a first email is about, until they change it. */
const aboutTheirHome = (address: string) =>
  address === ADDRESS_NOT_GIVEN ? 'Your home' : `Your home: ${address}`;

/** A long chain adds nothing: mail apps only need the last few. */
const MOST_IDS = 10;

const ID_BRACKETS = /[<>\s]/g;

/** Message ids as mail apps write them, oldest first, each one once. */
export function replyIds(
  emails: { messageId: string | null; at: Date }[]
): string[] {
  const ids = [...emails]
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .map((e) => e.messageId?.replace(ID_BRACKETS, ''))
    .filter((id): id is string => Boolean(id));
  return [...new Set(ids)].slice(-MOST_IDS).map((id) => `<${id}>`);
}

/** The texts in these conversations, newest first. */
export const readTexts = async (threadIds: string[]): Promise<TextRow[]> =>
  threadIds.length === 0
    ? []
    : database.smsMessage.findMany({
        where: { threadId: { in: threadIds } },
        orderBy: { createdAt: 'desc' },
        take: MOST,
        select: TEXT,
      });

/** The app's own emails with one address, newest first. */
export const readAppEmails = (address: string) =>
  database.emailMessage.findMany({
    where: { counterparty: address },
    orderBy: { createdAt: 'desc' },
    take: MOST,
    select: APP_EMAIL,
  });

/**
 * The seller this email address belongs to, or null. A live card first, then
 * the newest. Only a seller's own address counts, never an agent's.
 */
export async function sellerWithEmail(address: string): Promise<string | null> {
  const deals = await database.deal.findMany({
    where: { sellerEmail: { equals: address, mode: 'insensitive' } },
    select: NEED_CARD,
    take: 20,
  });
  return cardFinder(deals.map(toNeedCard))(null, address)?.id ?? null;
}

export async function loadSellerThread(
  dealId: string,
  opts: { waiting: boolean; now?: Date }
): Promise<SellerThread | null> {
  const now = opts.now ?? new Date();
  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: NEED_CARD,
  });
  if (!deal) {
    return null;
  }
  const card = toNeedCard(deal);
  const phone = ukMobileE164(card.sellerPhone);
  const email = card.sellerEmail?.trim().toLowerCase() || null;

  let complete = true;
  const read = <T>(what: string, rows: Promise<T[]>): Promise<T[]> =>
    rows.catch((err) => {
      complete = false;
      console.error(`[seller-thread] could not read ${what}`, err);
      return [];
    });

  const readConversations = async () => {
    const threads = await read(
      'text conversations',
      database.smsThread.findMany({
        where: { OR: [{ dealId }, ...(phone ? [{ phone }] : [])] },
        select: {
          id: true,
          mode: true,
          facts: true,
          handoverReason: true,
          lastInboundAt: true,
          updatedAt: true,
        },
      })
    );
    const texts = await read('texts', readTexts(threads.map((t) => t.id)));
    return { threads, texts };
  };

  const [{ threads, texts }, gmail, app, logs, forms, { people, agents }] =
    await Promise.all([
      readConversations(),
      read<GmailRow>(
        'Gmail emails',
        database.dealEmail.findMany({
          where: { dealId, removedAt: null },
          orderBy: { sentAt: 'desc' },
          take: MOST,
          select: GMAIL,
        })
      ),
      read<AppEmailRow & { readAt: Date | null }>(
        'app emails',
        database.emailMessage.findMany({
          where: {
            OR: [{ dealId }, ...(email ? [{ counterparty: email }] : [])],
          },
          orderBy: { createdAt: 'desc' },
          take: MOST,
          select: APP_EMAIL,
        })
      ),
      read(
        'calls and notes',
        database.dealActivity.findMany({
          where: { dealId, action: { in: THREAD_LOGS } },
          orderBy: { createdAt: 'desc' },
          take: MOST,
          select: {
            id: true,
            action: true,
            detail: true,
            userId: true,
            createdAt: true,
          },
        })
      ),
      read(
        'enquiries',
        database.quoteDealLink.findMany({
          where: { dealId },
          select: {
            quoteRequest: {
              select: {
                id: true,
                source: true,
                sellerSituation: true,
                propertyType: true,
                bedrooms: true,
                createdAt: true,
              },
            },
          },
        })
      ),
      loadPeople([card], () => opts.waiting, now),
    ]);

  const [staff, account] = await Promise.all([
    loadStaffNames([
      ...texts.map((t) => t.userId),
      ...app.map((e) => e.sentBy),
      ...logs.map((l) => l.userId),
    ]),
    // Old rows do not say which mailbox they came from: it was the main one.
    gmail.some((g) => g.mailbox === null)
      ? getGoogleStatus()
          .then((g) => g.email)
          .catch(() => null)
      : null,
  ]);
  const person = people.get(dealId) as SellerPerson;
  const names: Names = { seller: person.first, sellerEmail: email, staff };

  const items: ThreadItem[] = [
    ...forms.map(
      ({ quoteRequest: q }): ThreadItem => ({
        kind: 'event',
        id: q.id,
        at: q.createdAt,
        icon: 'form',
        text: factsLine({
          sellerType: q.sellerSituation ?? '',
          bedrooms: q.bedrooms,
          propertyType: q.propertyType ?? '',
          form: q.source,
        }),
        href: `/quotes/${q.id}`,
      })
    ),
    ...texts.map((t) => textMessage(t, names)),
    ...gmail.map((g) => gmailMessage(g, names, account)),
    ...withoutCopies(gmail, app).map((a) => appEmail(a, names)),
    ...logs.flatMap((l) => logItem(l, names) ?? []),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  // The number they last wrote from. A second phone is still them.
  const talking =
    [...threads].sort(
      (a, b) =>
        (b.lastInboundAt?.getTime() ?? 0) - (a.lastInboundAt?.getTime() ?? 0) ||
        b.updatedAt.getTime() - a.updatedAt.getTime()
    )[0] ?? null;
  const stopped = talking?.mode === 'opted_out';
  const lastEmail = items
    .filter((i) => i.kind === 'message')
    .filter((m) => m.via === 'email' && !m.aside)
    .at(-1);

  return {
    card,
    person,
    agent: agents.get(dealId) ?? null,
    items,
    complete,
    text: {
      ready: Boolean(talking ?? phone) && smsConfigured() && !stopped,
      stopped,
      threadId: talking?.id ?? null,
      mode: talking?.mode ?? null,
      reason: talking?.handoverReason ?? null,
      facts: (talking?.facts ?? {}) as Record<string, string | null>,
    },
    subject: lastEmail?.subject
      ? { text: replySubject(lastEmail.subject), first: false }
      : { text: aboutTheirHome(card.address), first: true },
    replyIds: replyIds(
      [
        ...gmail
          .filter((g) => g.fromEmail.trim().toLowerCase() === email)
          .map((g) => ({ ...g, at: g.sentAt })),
        ...app
          .filter((a) => a.counterparty === email)
          .map((a) => ({ ...a, at: a.createdAt })),
      ].filter((e) => e.direction === 'inbound')
    ),
    wroteBy: lastWayIn(items),
    unread: app
      .filter((e) => e.direction === 'inbound' && !e.readAt)
      .map((e) => e.id),
  };
}
