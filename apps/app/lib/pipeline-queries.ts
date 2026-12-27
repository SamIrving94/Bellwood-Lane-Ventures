import { database } from '@repo/database';
import type { DealStatus } from '@repo/database/generated/client';
import { CARD_SUMMARY_ACTION, NOT_NOW } from './pipeline-stages';

/**
 * Pipeline reads shared by the Pipeline page and Home. Each one returns an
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

/** Ids of the parked cards, to tell "Not now" from a card that is closed. */
export async function notNowIds(): Promise<string[]> {
  const plans = await database.dealPlan
    .findMany({ where: { lostReason: NOT_NOW }, select: { dealId: true } })
    .catch(() => []);
  return plans.map((p) => p.dealId);
}

export type ClosedCard = {
  id: string;
  status: DealStatus;
  /** When it was lost, or when the sale completed. */
  stageEnteredAt: Date;
  sellerName: string | null;
  address: string;
  postcode: string;
  lostReason: string | null;
  /** What we paid, or our offer when the price was never written down. */
  paidPence: number | null;
};

/** The most a page of old sellers needs. Find looks through all of them. */
const MOST_CLOSED = 300;

/** Everyone who is lost or done, newest first. Not the parked ones. */
export async function loadClosed(): Promise<ClosedCard[]> {
  const deals = await database.deal.findMany({
    where: {
      status: { in: ['completed', 'rejected', 'withdrawn'] },
      NOT: { status: 'withdrawn', plan: { is: { lostReason: NOT_NOW } } },
    },
    orderBy: { stageEnteredAt: 'desc' },
    take: MOST_CLOSED,
    select: {
      id: true,
      status: true,
      stageEnteredAt: true,
      sellerName: true,
      address: true,
      postcode: true,
      acquisitionPricePence: true,
      ourOfferPence: true,
      plan: { select: { lostReason: true } },
    },
  });
  return deals.map(
    ({ plan, acquisitionPricePence, ourOfferPence, ...deal }) => ({
      ...deal,
      lostReason: plan?.lostReason ?? null,
      paidPence: acquisitionPricePence ?? ourOfferPence,
    })
  );
}
