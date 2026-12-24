import { database } from '@repo/database';
import { cache } from 'react';
import { type DoNowItem, doNowItems } from './do-now';
import { CARD_SUMMARY_ACTION, NOT_NOW } from './pipeline-stages';

/**
 * Pipeline reads shared by the Pipeline page and Today. Each one returns an
 * empty result instead of throwing, so a missing table or a slow query never
 * takes the board down with it.
 */

/** The newest model read (display-only) for each card, by deal id. */
export async function loadCardSummaries(
  dealIds: string[]
): Promise<Map<string, string>> {
  if (dealIds.length === 0) {
    return new Map();
  }
  const rows = await database.dealActivity
    .findMany({
      where: { dealId: { in: dealIds }, action: CARD_SUMMARY_ACTION },
      orderBy: { createdAt: 'desc' },
      distinct: ['dealId'],
      select: { dealId: true, detail: true },
    })
    .catch(() => []);
  const out = new Map<string, string>();
  for (const r of rows) {
    if (r.detail) {
      out.set(r.dealId, r.detail);
    }
  }
  return out;
}

export type NotNowCard = {
  id: string;
  status: 'withdrawn';
  stageEnteredAt: Date;
  nextStepAt: Date | null;
  nextStepNote: string | null;
  sellerName: string | null;
  address: string;
  postcode: string;
};

/** Every parked ("Not now") seller, soonest check-in first. */
export async function loadNotNow(): Promise<NotNowCard[]> {
  const plans = await database.dealPlan
    .findMany({
      where: { lostReason: NOT_NOW },
      select: { dealId: true, nextStepAt: true, nextStepNote: true },
    })
    .catch(() => []);
  if (plans.length === 0) {
    return [];
  }
  const deals = await database.deal.findMany({
    where: { id: { in: plans.map((p) => p.dealId) }, status: 'withdrawn' },
    select: {
      id: true,
      stageEnteredAt: true,
      sellerName: true,
      address: true,
      postcode: true,
    },
  });
  const byDeal = new Map(plans.map((p) => [p.dealId, p]));
  return deals
    .map((d) => ({
      ...d,
      status: 'withdrawn' as const,
      nextStepAt: byDeal.get(d.id)?.nextStepAt ?? null,
      nextStepNote: byDeal.get(d.id)?.nextStepNote ?? null,
    }))
    .sort(
      (a, b) =>
        (a.nextStepAt?.getTime() ?? Number.POSITIVE_INFINITY) -
        (b.nextStepAt?.getTime() ?? Number.POSITIVE_INFINITY)
    );
}

/** Parked sellers whose check-in date has come. */
export async function loadCheckInsDue(now = new Date()): Promise<NotNowCard[]> {
  const all = await loadNotNow();
  return all.filter((c) => c.nextStepAt && c.nextStepAt <= now);
}

/** Ids of parked cards, so "Lost & done" can leave them out. */
export async function notNowIds(): Promise<string[]> {
  const plans = await database.dealPlan
    .findMany({ where: { lostReason: NOT_NOW }, select: { dealId: true } })
    .catch(() => []);
  return plans.map((p) => p.dealId);
}

/**
 * Everyone in "Do now", across every open card. Cached per request: the
 * layout (red badge) and Today (list and heading) both ask for it.
 */
export const loadDoNow = cache(async (): Promise<DoNowItem[]> => {
  const [cards, checkIns] = await Promise.all([
    database.deal.findMany({
      where: { status: { notIn: ['completed', 'rejected', 'withdrawn'] } },
      select: {
        id: true,
        status: true,
        stageEnteredAt: true,
        sellerName: true,
        address: true,
        postcode: true,
      },
    }),
    loadCheckInsDue(),
  ]);
  const plans = await database.dealPlan
    .findMany({
      where: { dealId: { in: cards.map((d) => d.id) } },
      select: { dealId: true, nextStepAt: true },
    })
    .catch(() => []);
  const nextByDeal = new Map(plans.map((p) => [p.dealId, p.nextStepAt]));
  return doNowItems(
    cards.map((d) => ({ ...d, nextStepAt: nextByDeal.get(d.id) ?? null })),
    checkIns
  );
});
