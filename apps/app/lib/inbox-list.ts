import { database } from '@repo/database';
import { SELLER_MESSAGE } from '@repo/database/pipeline';
import { isDeliveryProblem } from '@repo/email/delivery';
import { outwardCode } from '@repo/push/message';
import { phoneKey } from '@repo/sms';
import { cache } from 'react';
import { previewLine } from './inbox-thread';
import { type UpdateEvent, loadUpdates, theirLastWords } from './latest-update';
import type { NeedCard } from './needs-you';
import {
  NEED_CARD,
  type NeedsYou,
  cardFinder,
  loadNeedsYou,
  toNeedCard,
} from './needs-you-queries';
import { cardName, readablePhone } from './seller-people';
import { ukPast } from './uk-time';

/**
 * The Inbox: one row per person, whichever way they write. A seller is one
 * row for their texts, their emails and their tracking page together
 * (founder, 24 Dec 2026). "Waiting for you" is the same people as "They got
 * in touch" on Home: both come from needs-you-queries.ts.
 */

export type InboxRow = {
  key: string;
  href: string;
  /** On a card, so `key` is that card. */
  seller: boolean;
  name: string;
  /** "CT1", "New number", or an agent's firm. */
  tag: string | null;
  at: Date;
  when: string;
  via: 'text' | 'email' | 'page' | 'call';
  line: string;
  /** A seller, or a number on no card, who nobody has answered. */
  waiting: boolean;
  /** Anybody else's email that nobody has opened. */
  unread: boolean;
  /** Our last message to them did not arrive. */
  failed: boolean;
};

export type Inbox = {
  waiting: InboxRow[];
  /** New emails from anybody else: an agent, a solicitor, an investor. */
  others: InboxRow[];
  /** Everyone else who has written to us, newest first. */
  earlier: InboxRow[];
  /** People we wrote to who have never written back. */
  noReply: InboxRow[];
  /** False when something could not be read: say so. */
  complete: boolean;
};

type Said = {
  at: Date;
  via: InboxRow['via'];
  theirs: boolean;
  /** One of our set emails: always the same words, so they say nothing. */
  auto: boolean;
  words: string;
  failed: boolean;
};

/** One line for what was last said, either way. */
export function rowLine({ via, theirs, auto, words, failed }: Said): string {
  const what = via === 'text' ? 'a text' : 'an email';
  if (theirs) {
    return words || `They sent ${what}.`;
  }
  if (failed) {
    return `Not delivered: ${words || what}`;
  }
  return words && !(auto && via === 'email')
    ? `Kept: ${words}`
    : `Kept sent ${auto ? 'an automatic' : 'an'} ${via === 'text' ? 'text' : 'email'}.`;
}

/** The message in an event. Null for a call, a note or anything else. */
function saidIn(e: UpdateEvent): Said | null {
  if (e.kind === 'log') {
    return e.action === SELLER_MESSAGE
      ? {
          at: e.at,
          via: 'page',
          theirs: true,
          auto: false,
          words: previewLine(e.detail),
          failed: false,
        }
      : null;
  }
  const words = previewLine(e.body);
  return {
    at: e.at,
    via: e.kind,
    theirs: e.direction === 'inbound',
    auto: e.auto,
    words: words && e.from ? `${e.from}: ${words}` : words,
    failed: e.failed,
  };
}

const newest = <T extends { at: Date }>(rows: T[]): T | null =>
  rows.reduce<T | null>((a, b) => (!a || b.at > a.at ? b : a), null);

/** A row, and whether they have ever written to us. */
type Person = { row: InboxRow; wroteBack: boolean };

/**
 * One seller's row. Null when nothing has been said either way. Pure: the
 * tests give it made-up events.
 */
export function sellerRow(
  card: NeedCard,
  events: UpdateEvent[],
  opts: { waitingSince: Date | null; now: Date }
): Person | null {
  const { waitingSince, now } = opts;
  const said = events.flatMap((e) => saidIn(e) ?? []);
  const last = newest(said);
  const row = {
    key: card.id,
    href: `/inbox/seller/${card.id}`,
    seller: true,
    name: cardName(card),
    tag: outwardCode(card.postcode),
  };
  if (waitingSince) {
    // What THEY said, not the automatic answer that went back.
    const theirs = theirLastWords(events);
    const at = theirs?.at ?? waitingSince;
    const by = theirs?.by ?? 'text';
    return {
      row: {
        ...row,
        at,
        when: ukPast(at, now),
        via: by === 'form' ? 'page' : by,
        line: theirs?.text ?? 'They got in touch.',
        waiting: true,
        unread: false,
        failed: false,
      },
      wroteBack: true,
    };
  }
  return last
    ? {
        row: {
          ...row,
          at: last.at,
          when: ukPast(last.at, now),
          via: last.via,
          line: rowLine(last),
          waiting: false,
          unread: false,
          failed: last.failed,
        },
        wroteBack: said.some((s) => s.theirs),
      }
    : null;
}

const newestFirst = (a: InboxRow, b: InboxRow) =>
  b.at.getTime() - a.at.getTime();

/** Newest first. Older than this and they are in the seller's own thread. */
const MOST = 1000;

/** Texts with numbers on no card, newest text of each. */
async function numberRows(
  threads: { id: string; phone: string }[],
  waiting: Set<string>,
  now: Date
): Promise<Person[]> {
  if (threads.length === 0) {
    return [];
  }
  const texts = await database.smsMessage.findMany({
    where: { threadId: { in: threads.map((t) => t.id) } },
    orderBy: { createdAt: 'desc' },
    distinct: ['threadId', 'direction'],
    select: {
      threadId: true,
      direction: true,
      author: true,
      body: true,
      status: true,
      createdAt: true,
    },
  });
  return threads.flatMap((t) => {
    const said = texts
      .filter((m) => m.threadId === t.id)
      .map(
        (m): Said => ({
          at: m.createdAt,
          via: 'text',
          theirs: m.direction === 'inbound',
          auto: m.author !== 'person',
          words: previewLine(m.body),
          failed: ['failed', 'undelivered'].includes(m.status),
        })
      );
    const isWaiting = waiting.has(t.id);
    const last = newest(isWaiting ? said.filter((s) => s.theirs) : said);
    return last
      ? [
          {
            row: {
              key: t.id,
              href: `/inbox/number/${t.id}`,
              seller: false,
              name: readablePhone(t.phone),
              tag: 'New number',
              at: last.at,
              when: ukPast(last.at, now),
              via: 'text' as const,
              line: rowLine(last),
              waiting: isWaiting,
              unread: false,
              failed: last.failed,
            },
            wroteBack: said.some((s) => s.theirs),
          },
        ]
      : [];
  });
}

/** Agents, solicitors, investors: anyone emailed who is not a seller. */
async function otherPeople(
  sellerEmails: Set<string>,
  cardIds: Set<string>,
  now: Date
): Promise<Person[]> {
  const emails = await database.emailMessage.findMany({
    orderBy: { createdAt: 'desc' },
    take: MOST,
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
  const people = new Map<string, typeof emails>();
  for (const e of emails) {
    if (!sellerEmails.has(e.counterparty)) {
      people.set(e.counterparty, [...(people.get(e.counterparty) ?? []), e]);
    }
  }
  // Filed on a card: that card's row already shows it.
  for (const [address, [last]] of people) {
    if (last.dealId && cardIds.has(last.dealId)) {
      people.delete(address);
    }
  }
  const quoteIds = [...people.values()].flatMap(
    (list) => list.find((e) => e.quoteRequestId)?.quoteRequestId ?? []
  );
  const quotes = new Map(
    (
      await database.quoteRequest.findMany({
        where: { id: { in: quoteIds } },
        select: { id: true, contactName: true, firmName: true },
      })
    ).map((q) => [q.id, q])
  );
  return [...people].map(([address, list]) => {
    const last = list[0];
    const quote = quotes.get(
      list.find((e) => e.quoteRequestId)?.quoteRequestId ?? ''
    );
    const theirs = last.direction === 'inbound';
    const auto = !theirs && last.sentBy === null;
    const failed = Boolean(
      last.deliveryStatus && isDeliveryProblem(last.deliveryStatus)
    );
    return {
      row: {
        key: address,
        href: `/inbox/${encodeURIComponent(address)}`,
        seller: false,
        name: quote?.contactName.trim() || address,
        tag: quote?.firmName ?? null,
        at: last.createdAt,
        when: ukPast(last.createdAt, now),
        via: 'email' as const,
        line: rowLine({
          at: last.createdAt,
          via: 'email',
          theirs,
          // Not a seller, so what the email was is worth a look: its subject.
          auto: false,
          words: auto
            ? last.subject
            : previewLine(last.textBody) || last.subject,
          failed,
        }),
        waiting: false,
        unread: list.some((e) => e.direction === 'inbound' && !e.readAt),
        failed,
      },
      wroteBack: list.some((e) => e.direction === 'inbound'),
    };
  });
}

export async function loadInbox(
  needs: NeedsYou,
  now: Date = new Date()
): Promise<Inbox> {
  let { complete } = needs;
  const read = <T>(what: string, rows: Promise<T[]>): Promise<T[]> =>
    rows.catch((err) => {
      complete = false;
      console.error(`[inbox] could not read ${what}`, err);
      return [];
    });
  const [deals, threads] = await Promise.all([
    read(
      'sellers',
      database.deal.findMany({
        orderBy: { updatedAt: 'desc' },
        take: MOST,
        select: NEED_CARD,
      })
    ),
    read(
      'text conversations',
      database.smsThread.findMany({
        where: { mode: { not: 'ignored' } },
        orderBy: { updatedAt: 'desc' },
        take: MOST,
        select: { id: true, phone: true, dealId: true },
      })
    ),
  ]);
  const cards = new Map(deals.map((d) => [d.id, toNeedCard(d)]));
  const waiting = needs.items.filter((n) => n.kind === 'wrote');
  for (const { card } of waiting) {
    cards.set(card.id, card);
  }
  const all = [...cards.values()];
  const since = new Map(waiting.map((n) => [n.card.id, n.at ?? now]));
  const findCard = cardFinder(all);

  const [updates, numbers, others] = await Promise.all([
    loadUpdates(all),
    read(
      'unknown numbers',
      numberRows(
        threads.filter((t) => !findCard(t.dealId, phoneKey(t.phone))),
        new Set(needs.unknown.map((u) => u.threadId)),
        now
      )
    ),
    read(
      'other people',
      otherPeople(
        new Set(all.flatMap((c) => c.sellerEmail?.trim().toLowerCase() || [])),
        new Set(cards.keys()),
        now
      )
    ),
  ]);
  const sellers = all.flatMap(
    (card) =>
      sellerRow(card, updates.events.get(card.id) ?? [], {
        waitingSince: since.get(card.id) ?? null,
        now,
      }) ?? []
  );
  // An agent's new email is not a seller waiting: the top group is the same
  // people as on Home, and no one else. It comes straight after them.
  const inTouch = [...sellers, ...numbers];
  const rest = [...inTouch, ...others].filter(
    (p) => !(p.row.waiting || p.row.unread)
  );
  const rows = (people: Person[]) => people.map((p) => p.row).sort(newestFirst);
  return {
    waiting: rows(inTouch.filter((p) => p.row.waiting)),
    others: rows(others.filter((p) => p.row.unread)),
    earlier: rows(rest.filter((p) => p.wroteBack)),
    noReply: rows(rest.filter((p) => !p.wroteBack)),
    complete: complete && updates.complete,
  };
}

/** Once for each page: the list, and the line above it, both ask. */
export const readInbox = cache(async () => loadInbox(await loadNeedsYou()));
