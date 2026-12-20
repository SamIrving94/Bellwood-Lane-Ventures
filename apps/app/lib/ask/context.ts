import 'server-only';

import { database } from '@repo/database';
import { firstName, outwardCode } from '@repo/push/message';
import { CARD_SUMMARY_ACTION } from '../pipeline-stages';
import { OPEN_STAGES, type OpenStage } from './plan';

/**
 * What "Ask Kept" knows, and what its home screen shows.
 *
 * Every read returns an empty result instead of throwing, so a slow query
 * or a table not migrated yet never takes the home screen down.
 */

const STAGE_NAME: Record<OpenStage, string> = {
  new_lead: 'New',
  contacted: 'Talking',
  valuation: 'Viewing',
  offer_made: 'Offer sent',
  under_offer: 'Agreed',
  exchanged: 'Exchanged',
};

export type AskCard = {
  id: string;
  /** What a founder calls it: "Margaret, SE9" or the first address line. */
  name: string;
  sellerName: string | null;
  address: string;
  postcode: string;
  stage: OpenStage;
  stageName: string;
  createdAt: Date;
  stageEnteredAt: Date;
  nextStepAt: Date | null;
  nextStepNote: string | null;
  read: string | null;
};

export function cardName(deal: {
  sellerName: string | null;
  address: string;
  postcode: string;
}): string {
  const first = firstName(deal.sellerName);
  const area = outwardCode(deal.postcode);
  if (first && area) {
    return `${first}, ${area}`;
  }
  if (first) {
    return first;
  }
  const line = deal.address.split(',')[0]?.trim();
  return line && !/not given/i.test(line) ? line : (area ?? 'A seller');
}

/** Every open card, newest activity first (at most 120). */
export async function loadOpenCards(): Promise<AskCard[]> {
  const deals = await database.deal
    .findMany({
      where: { status: { in: [...OPEN_STAGES] } },
      orderBy: { updatedAt: 'desc' },
      take: 120,
      select: {
        id: true,
        sellerName: true,
        address: true,
        postcode: true,
        status: true,
        createdAt: true,
        stageEnteredAt: true,
      },
    })
    .catch(() => []);
  if (deals.length === 0) {
    return [];
  }
  const ids = deals.map((d) => d.id);
  const [plans, reads] = await Promise.all([
    database.dealPlan
      .findMany({
        where: { dealId: { in: ids } },
        select: { dealId: true, nextStepAt: true, nextStepNote: true },
      })
      .catch(() => []),
    database.dealActivity
      .findMany({
        where: { dealId: { in: ids }, action: CARD_SUMMARY_ACTION },
        orderBy: { createdAt: 'desc' },
        distinct: ['dealId'],
        select: { dealId: true, detail: true },
      })
      .catch(() => []),
  ]);
  const planBy = new Map(plans.map((p) => [p.dealId, p]));
  const readBy = new Map(reads.map((r) => [r.dealId, r.detail]));
  return deals.map((d) => {
    const stage = d.status as OpenStage;
    const plan = planBy.get(d.id);
    return {
      id: d.id,
      name: cardName(d),
      sellerName: d.sellerName,
      address: d.address,
      postcode: d.postcode,
      stage,
      stageName: STAGE_NAME[stage],
      createdAt: d.createdAt,
      stageEnteredAt: d.stageEnteredAt,
      nextStepAt: plan?.nextStepAt ?? null,
      nextStepNote: plan?.nextStepNote ?? null,
      read: readBy.get(d.id) ?? null,
    };
  });
}

export type FeedItem = {
  id: string;
  kind: 'new_lead' | 'seller_email' | 'call_booked' | 'seller_text';
  title: string;
  dealId: string;
  name: string;
  at: Date;
};

const DAY = 24 * 60 * 60 * 1000;

/**
 * The latest things that happened, newest first: the same events that buzz
 * a phone (new leads, emails in, calls booked).
 */
export async function loadLatest(
  cards: AskCard[],
  now = new Date(),
  limit = 8
): Promise<FeedItem[]> {
  const since = new Date(now.getTime() - 7 * DAY);
  const byId = new Map(cards.map((c) => [c.id, c]));

  const [emails, bookings] = await Promise.all([
    database.dealEmail
      .findMany({
        where: {
          direction: 'inbound',
          dealId: { not: null },
          sentAt: { gte: since },
        },
        orderBy: { sentAt: 'desc' },
        take: limit,
        select: { id: true, dealId: true, sentAt: true },
      })
      .catch(() => []),
    database.dealActivity
      .findMany({
        where: { action: 'call_booked', createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: { id: true, dealId: true, createdAt: true },
      })
      .catch(() => []),
  ]);

  const items: FeedItem[] = [];
  for (const c of cards) {
    if (c.createdAt >= since) {
      items.push({
        id: `lead-${c.id}`,
        kind: 'new_lead',
        title: 'New lead',
        dealId: c.id,
        name: c.name,
        at: c.createdAt,
      });
    }
  }
  for (const e of emails) {
    const card = e.dealId ? byId.get(e.dealId) : undefined;
    if (card) {
      items.push({
        id: `email-${e.id}`,
        kind: 'seller_email',
        title: 'New email',
        dealId: card.id,
        name: card.name,
        at: e.sentAt,
      });
    }
  }
  for (const b of bookings) {
    const card = byId.get(b.dealId);
    if (card) {
      items.push({
        id: `call-${b.id}`,
        kind: 'call_booked',
        title: 'Call booked',
        dealId: card.id,
        name: card.name,
        at: b.createdAt,
      });
    }
  }
  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
}

export type DueItem = {
  dealId: string;
  name: string;
  note: string | null;
  at: Date;
  overdue: boolean;
};

const ukDay = (d: Date): string =>
  d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

/** Next steps due by the end of today (UK), overdue first. */
export function dueToday(cards: AskCard[], now = new Date()): DueItem[] {
  const today = ukDay(now);
  const due: DueItem[] = [];
  for (const c of cards) {
    if (c.nextStepAt && ukDay(c.nextStepAt) <= today) {
      due.push({
        dealId: c.id,
        name: c.name,
        note: c.nextStepNote,
        at: c.nextStepAt,
        overdue: c.nextStepAt < now,
      });
    }
  }
  return due.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Open cards with no next step at all (the CRM rule: every card has one). */
export function withoutNextStep(cards: AskCard[]): AskCard[] {
  return cards.filter((c) => !c.nextStepAt);
}

/** Pending founder to-dos (the Today page's list), top few. */
export async function loadPendingActions(limit = 3) {
  const [count, top] = await Promise.all([
    database.founderAction
      .count({ where: { status: { in: ['pending', 'in_progress'] } } })
      .catch(() => 0),
    database.founderAction
      .findMany({
        where: { status: { in: ['pending', 'in_progress'] } },
        orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
        take: limit,
        select: { id: true, title: true, priority: true, dealId: true },
      })
      .catch(() => []),
  ]);
  return { count, top };
}
