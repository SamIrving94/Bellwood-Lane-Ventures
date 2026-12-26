import 'server-only';

import { database } from '@repo/database';
import { firstName } from '@repo/database/person-name';
import { outwardCode } from '@repo/push/message';
import { CARD_SUMMARY_ACTION } from '../pipeline-stages';
import { OPEN_STAGES, type OpenStage } from './plan';

/**
 * What "Ask Kept" knows about the open cards.
 *
 * Every read returns an empty result instead of throwing, so a slow query
 * or a table not migrated yet never takes the chat down.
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
