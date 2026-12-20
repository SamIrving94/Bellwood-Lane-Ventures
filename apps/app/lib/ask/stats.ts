import 'server-only';

import { leadChannelLabel } from '@repo/analytics/lead-source';
import { database } from '@repo/database';
import { outwardCode } from '@repo/push/message';
import { cardSourceLabel, stageLabel } from '../pipeline-stages';
import { MAX_DAYS, type StatActivity, type StatDeal } from './views';

/**
 * The rows Ask Kept's charts count from. READ-ONLY: findMany and nothing
 * else, and the select is the privacy rule: no names, phones, emails,
 * addresses, prices or notes ever reach a chart (only the outward code).
 * One read per question, a year back at most; every read falls back to
 * empty so a slow query never takes the answer down.
 */

const DAY = 24 * 60 * 60 * 1000;

export async function loadStats(now: Date = new Date()): Promise<{
  deals: StatDeal[];
  activities: StatActivity[];
}> {
  const since = new Date(now.getTime() - MAX_DAYS * DAY);
  const activities = await database.dealActivity
    .findMany({
      where: {
        createdAt: { gte: since },
        action: { in: ['contact', 'status_change'] },
      },
      select: { dealId: true, action: true, detail: true, createdAt: true },
    })
    .catch(() => [] as StatActivity[]);

  const deals = await database.deal
    .findMany({
      where: {
        OR: [
          { createdAt: { gte: since } },
          {
            status: {
              in: [
                'new_lead',
                'contacted',
                'valuation',
                'offer_made',
                'under_offer',
                'exchanged',
              ],
            },
          },
          { id: { in: [...new Set(activities.map((a) => a.dealId))] } },
        ],
      },
      select: {
        id: true,
        createdAt: true,
        status: true,
        source: true,
        postcode: true,
      },
    })
    .catch(() => []);
  if (deals.length === 0) {
    return { deals: [], activities };
  }
  const ids = deals.map((d) => d.id);
  const [plans, links] = await Promise.all([
    database.dealPlan
      .findMany({
        where: { dealId: { in: ids }, lostReason: { not: null } },
        select: { dealId: true, lostReason: true, updatedAt: true },
      })
      .catch(() => []),
    database.quoteDealLink
      .findMany({
        where: { dealId: { in: ids } },
        orderBy: { createdAt: 'asc' },
        select: {
          dealId: true,
          quoteRequest: {
            select: {
              source: true,
              visitSource: { select: { channel: true } },
            },
          },
        },
      })
      .catch(() => []),
  ]);
  const planBy = new Map(plans.map((p) => [p.dealId, p]));
  const linkBy = new Map<string, (typeof links)[number]>();
  for (const l of links) {
    if (!linkBy.has(l.dealId)) {
      linkBy.set(l.dealId, l);
    }
  }
  return {
    activities,
    deals: deals.map((d) => {
      const q = linkBy.get(d.id)?.quoteRequest;
      const plan = planBy.get(d.id);
      return {
        id: d.id,
        createdAt: d.createdAt,
        status: d.status,
        stageName: stageLabel(d.status),
        sourceLabel: cardSourceLabel({
          dealSource: d.source,
          formSource: q?.source,
          channelLabel: leadChannelLabel(q?.visitSource?.channel),
        }),
        area: outwardCode(d.postcode),
        lostReason: plan?.lostReason ?? null,
        lostAt: plan?.updatedAt ?? null,
      };
    }),
  };
}
