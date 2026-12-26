import { database } from '@repo/database';
import type { Prisma } from '@repo/database/generated/client';
import { SELLER_MESSAGE, SELLER_RANG } from '@repo/database/pipeline';
import { phoneKey } from '@repo/sms';
import { cache } from 'react';
import {
  type Contact,
  type NeedCard,
  type NeedList,
  type UnknownNumber,
  WROTE_DAYS,
  isClosed,
  saidOnlyStop,
  whoNeedsYou,
} from './needs-you';
import { NOT_NOW, chaseTries } from './pipeline-stages';
import { MOVE_DATE } from './seller-outcome';
import { ukAt } from './uk-time';

/**
 * The reads behind the "who needs you" list. Light on purpose: the red badge
 * runs them on every page, so dates only. The words of a message are read
 * for the page that shows them (latest-update.ts); the one exception here is
 * the last text of a conversation that said STOP.
 */

const DAY = 24 * 60 * 60 * 1000;

const ID_BRACKETS = /[<>\s]/g;
const bareId = (id: string | null) => id?.replace(ID_BRACKETS, '') || null;

/**
 * What answers somebody who wrote: a call, a message, "No reply needed", a
 * day picked to come back to them, or an end to it. Moving their card is not
 * on it, nor the date that goes with a move, nor a note: until 26 Dec 2026 a
 * card dragged to Talking took their unread message off every list.
 */
const ANSWERS = [
  'contact',
  'seen',
  'next_step',
  'not_now',
  'lost_reason',
  'removed',
];

/** What counts as having dealt with a seller today. Not money or legal. */
const DEALT_WITH = [...ANSWERS, 'status_change', MOVE_DATE, 'brought_back'];

/** The columns a card needs before the rule can be asked about it. */
export const NEED_CARD = {
  id: true,
  status: true,
  stageEnteredAt: true,
  sellerName: true,
  address: true,
  postcode: true,
  sellerPhone: true,
  sellerEmail: true,
  plan: { select: { nextStepAt: true, nextStepNote: true, lostReason: true } },
} satisfies Prisma.DealSelect;

type Row = Prisma.DealGetPayload<{ select: typeof NEED_CARD }>;

export function toNeedCard({ plan, ...deal }: Row): NeedCard {
  return {
    ...deal,
    parked: deal.status === 'withdrawn' && plan?.lostReason === NOT_NOW,
    nextStepAt: plan?.nextStepAt ?? null,
    nextStepNote: plan?.nextStepNote ?? null,
  };
}

const emailKey = (email: string | null) => email?.trim().toLowerCase() || null;

/**
 * Finds the card a message belongs to. The card it is filed on wins while
 * that card is live. When it is closed, or there is none, an open card with
 * the same phone or email does: the same person, back again. Never a guess
 * at a different person.
 */
export function cardFinder(cards: NeedCard[]) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const people = new Map<string, NeedCard[]>();
  for (const c of cards) {
    for (const key of [phoneKey(c.sellerPhone), emailKey(c.sellerEmail)]) {
      if (key) {
        people.set(key, [...(people.get(key) ?? []), c]);
      }
    }
  }
  for (const list of people.values()) {
    // Live cards first, then the newest.
    list.sort(
      (a, b) =>
        Number(isClosed(a)) - Number(isClosed(b)) ||
        b.stageEnteredAt.getTime() - a.stageEnteredAt.getTime()
    );
  }
  return (dealId: string | null, person: string | null): NeedCard | null => {
    const filed = dealId ? byId.get(dealId) : undefined;
    if (filed && !isClosed(filed)) {
      return filed;
    }
    const same = person ? people.get(person)?.[0] : undefined;
    return same && (!filed || !isClosed(same)) ? same : (filed ?? null);
  };
}

export type NeedsYou = NeedList & {
  unknown: UnknownNumber[];
  /** THE number: the badge, the heading and the list all show it. */
  count: number;
  /** False when something could not be read. Never say "all done" then. */
  complete: boolean;
};

const EMPTY: NeedsYou = {
  items: [],
  booked: [],
  unknown: [],
  count: 0,
  complete: false,
};

/** On the board, or parked with a day to ask again. */
export const live: Prisma.DealWhereInput = {
  OR: [
    { status: { notIn: ['completed', 'rejected', 'withdrawn'] } },
    { status: 'withdrawn', plan: { is: { lostReason: NOT_NOW } } },
  ],
};

async function readNeedsYou(now: Date): Promise<NeedsYou> {
  const since = new Date(now.getTime() - WROTE_DAYS * DAY);
  let complete = true;
  // One source failing must not empty the list, or say that all is well.
  const read = <T>(what: string, rows: Promise<T[]>): Promise<T[]> =>
    rows.catch((err) => {
      complete = false;
      console.error(`[needs-you] could not read ${what}`, err);
      return [];
    });

  const [liveCards, threads, appEmails, gmailIn, gmailOut, theirs, ours] =
    await Promise.all([
      database.deal.findMany({ where: live, select: NEED_CARD }),
      read(
        'texts',
        database.smsThread.findMany({
          where: { lastInboundAt: { gte: since }, mode: { not: 'ignored' } },
          select: {
            id: true,
            phone: true,
            dealId: true,
            lastInboundAt: true,
            optedOutAt: true,
          },
        })
      ),
      read(
        'app emails',
        database.emailMessage.findMany({
          where: {
            createdAt: { gte: since },
            OR: [
              { direction: 'inbound' },
              // Typed by one of us. A bounce is not an answer.
              { sentBy: { not: null }, deliveryStatus: null },
              {
                sentBy: { not: null },
                deliveryStatus: { notIn: ['bounced', 'failed'] },
              },
            ],
          },
          select: {
            direction: true,
            counterparty: true,
            dealId: true,
            messageId: true,
            createdAt: true,
          },
        })
      ),
      read(
        'emails in',
        database.dealEmail.findMany({
          where: {
            direction: 'inbound',
            dealId: { not: null },
            removedAt: null,
            sentAt: { gte: since },
          },
          orderBy: { sentAt: 'desc' },
          distinct: ['dealId'],
          select: {
            dealId: true,
            messageId: true,
            sentAt: true,
            createdAt: true,
          },
        })
      ),
      read(
        'emails out',
        database.dealEmail.groupBy({
          by: ['dealId'],
          where: {
            direction: 'outbound',
            dealId: { not: null },
            removedAt: null,
            sentAt: { gte: since },
          },
          _max: { sentAt: true },
        })
      ),
      read(
        'enquiries and calls in',
        database.dealActivity.findMany({
          where: {
            createdAt: { gte: since },
            userId: null,
            OR: [
              {
                action: {
                  in: [
                    'enquiry_linked',
                    'call_booked',
                    'call_cancelled',
                    SELLER_MESSAGE,
                  ],
                },
              },
              { action: 'contact', detail: { startsWith: SELLER_RANG } },
            ],
          },
          select: { dealId: true, action: true, createdAt: true },
        })
      ),
      read(
        'what we did',
        database.dealActivity.groupBy({
          by: ['dealId'],
          where: {
            createdAt: { gte: since },
            OR: [
              { userId: { not: null }, action: { in: ANSWERS } },
              // They picked a time, so they are not waiting for one.
              { action: 'call_booked' },
            ],
          },
          _max: { createdAt: true },
        })
      ),
    ]);

  // A bare STOP waits for nobody, so those conversations are left out.
  const stopped = threads.filter((t) => t.optedOutAt).map((t) => t.id);
  const lastTexts =
    stopped.length > 0
      ? await read(
          'texts that say stop',
          database.smsMessage.findMany({
            where: { threadId: { in: stopped }, direction: 'inbound' },
            orderBy: { createdAt: 'desc' },
            distinct: ['threadId'],
            select: { threadId: true, body: true },
          })
        )
      : [];
  const onlyStop = new Set(
    lastTexts.filter((m) => saidOnlyStop(m.body)).map((m) => m.threadId)
  );
  const wroteIn = threads.filter((t) => !onlyStop.has(t.id));

  // A closed seller only matters here if they wrote, so only those are read.
  const have = new Set(liveCards.map((c) => c.id));
  const missing = [
    ...wroteIn.map((t) => t.dealId),
    ...appEmails.map((e) => e.dealId),
    ...gmailIn.map((e) => e.dealId),
    ...theirs.map((a) => a.dealId),
  ].filter((id): id is string => id !== null && !have.has(id));
  const livePhones = new Set(liveCards.map((c) => phoneKey(c.sellerPhone)));
  // Numbers are stored as they were typed, so match on the last digits here
  // and on the whole number below.
  const endings = wroteIn
    .filter((t) => !(t.dealId || livePhones.has(phoneKey(t.phone))))
    .map((t) => t.phone.slice(-3));
  const closedCards =
    missing.length + endings.length > 0
      ? await read(
          'closed sellers',
          database.deal.findMany({
            where: {
              NOT: live,
              OR: [
                { id: { in: missing } },
                ...[...new Set(endings)].map((end) => ({
                  sellerPhone: { endsWith: end },
                })),
              ],
            },
            select: NEED_CARD,
          })
        )
      : [];

  const cards = [...liveCards, ...closedCards].map(toNeedCard);
  const findCard = cardFinder(cards);
  const contacts = new Map<string, Contact>();
  const contact = (dealId: string): Contact => {
    let c = contacts.get(dealId);
    if (!c) {
      c = { wrote: null, answeredAt: null, dealtAt: null, tries: 0 };
      contacts.set(dealId, c);
    }
    return c;
  };
  const wrote = (
    card: Pick<NeedCard, 'id'> | null,
    message: NonNullable<Contact['wrote']>
  ) => {
    if (card) {
      const c = contact(card.id);
      if (!c.wrote || message.at > c.wrote.at) {
        c.wrote = message;
      }
    }
  };
  const answered = (dealId: string, at: Date | null) => {
    const c = contact(dealId);
    if (at && (!c.answeredAt || at > c.answeredAt)) {
      c.answeredAt = at;
    }
  };

  const strangers: UnknownNumber[] = [];
  for (const t of wroteIn) {
    const at = t.lastInboundAt ?? since;
    const card = findCard(t.dealId, phoneKey(t.phone));
    if (card) {
      wrote(card, { at, knownAt: at, by: 'text' });
    } else {
      strangers.push({ threadId: t.id, phone: t.phone, at });
    }
  }

  // The same email can reach the app twice: at once through the Inbox, then
  // from Gmail. It was known from the first time.
  const seenInApp = new Map<string, Date>();
  for (const e of appEmails) {
    const card = findCard(e.dealId, emailKey(e.counterparty));
    if (e.direction === 'inbound') {
      const id = bareId(e.messageId);
      if (id) {
        seenInApp.set(id, e.createdAt);
      }
      wrote(card, { at: e.createdAt, knownAt: e.createdAt, by: 'email' });
    } else if (card) {
      answered(card.id, e.createdAt);
    }
  }
  for (const e of gmailIn) {
    // Read from weeks back when a mailbox is first connected: then the date
    // on the email is the honest one.
    const readLive = e.createdAt.getTime() - e.sentAt.getTime() < DAY;
    const knownAt =
      seenInApp.get(bareId(e.messageId) ?? '') ??
      (readLive ? e.createdAt : e.sentAt);
    wrote(findCard(e.dealId, null), { at: e.sentAt, knownAt, by: 'email' });
  }
  for (const e of gmailOut) {
    if (e.dealId) {
      answered(e.dealId, e._max.sentAt);
    }
  }
  for (const a of theirs) {
    const card = findCard(a.dealId, null);
    // A booked call is the card's next step. On a closed card it is somebody
    // coming back, and only a person can put them on the board again.
    if (a.action === 'call_booked' && !(card && isClosed(card))) {
      continue;
    }
    wrote(card, {
      at: a.createdAt,
      knownAt: a.createdAt,
      by: a.action === 'contact' ? 'call' : 'form',
    });
  }
  for (const a of ours) {
    contact(a.dealId).dealtAt = a._max.createdAt;
  }

  const fresh = liveCards.filter((c) => c.status === 'new_lead');
  const [tries, repliedTo] = await Promise.all([
    fresh.length > 0
      ? read(
          'tries',
          database.dealActivity.findMany({
            where: {
              dealId: { in: fresh.map((c) => c.id) },
              action: 'contact',
            },
            select: {
              dealId: true,
              action: true,
              detail: true,
              createdAt: true,
            },
          })
        )
      : [],
    strangers.length > 0
      ? read(
          'replies to unknown numbers',
          database.smsMessage.findMany({
            where: {
              threadId: { in: strangers.map((s) => s.threadId) },
              author: 'person',
              status: { notIn: ['failed', 'blocked', 'undelivered'] },
            },
            select: { threadId: true, createdAt: true },
          })
        )
      : [],
  ]);
  for (const c of fresh) {
    contact(c.id).tries = chaseTries(
      tries.filter((t) => t.dealId === c.id),
      c.stageEnteredAt
    );
  }
  const unknown = strangers
    .filter(
      (s) =>
        !repliedTo.some((r) => r.threadId === s.threadId && r.createdAt > s.at)
    )
    .sort((a, b) => b.at.getTime() - a.at.getTime());

  const list = whoNeedsYou(cards, contacts, now);
  return {
    ...list,
    unknown,
    count: list.items.length + unknown.length,
    complete,
  };
}

/** How many sellers somebody here has dealt with since midnight. */
export async function countDoneToday(now: Date = new Date()): Promise<number> {
  const sellers = await database.dealActivity
    .groupBy({
      by: ['dealId'],
      where: {
        createdAt: { gte: ukAt(now, 0, 0) },
        userId: { not: null },
        action: { in: DEALT_WITH },
      },
    })
    .catch(() => []);
  return sellers.length;
}

/**
 * Everyone who needs a person now. Cached per request: the layout (badge)
 * and the page both ask. Never throws: a failed read comes back marked
 * incomplete, and the screen says so.
 */
export const loadNeedsYou = cache(
  (): Promise<NeedsYou> =>
    readNeedsYou(new Date()).catch((err) => {
      console.error('[needs-you] the list could not be read', err);
      return EMPTY;
    })
);
