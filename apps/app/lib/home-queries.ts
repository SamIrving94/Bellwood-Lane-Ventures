import { database } from '@repo/database';
import { sellerCopies } from './seller-todos';
import {
  NOT_ON_TODAY,
  type TodoRow,
  groupTodayActions,
  rowsTogether,
} from './today-groups';
import { todoHref, todoPlace } from './todo-links';
import { todoTitle } from './todo-words';

/**
 * What Home shows beside the list of sellers: the things that can wait. None
 * of it is in the number at the top, which counts sellers and nothing else
 * (needs-you-queries.ts).
 */

const HOUR = 60 * 60 * 1000;

/** Every open to-do but the copies of what a seller's own card says. */
async function openTodos() {
  const todos = await database.founderAction.findMany({
    where: {
      status: { in: ['pending', 'in_progress'] },
      type: { notIn: NOT_ON_TODAY },
    },
    // No cap: the counts on the page must be the real ones.
    select: {
      id: true,
      type: true,
      priority: true,
      agent: true,
      title: true,
      description: true,
      dealId: true,
      metadata: true,
      createdAt: true,
    },
  });
  const copies = await sellerCopies(database, todos).catch(
    () => new Map<string, string>()
  );
  return todos.filter((t) => !copies.has(t.id));
}

export type OpenTodo = Awaited<ReturnType<typeof openTodos>>[number];

const toRow = (t: OpenTodo): TodoRow => ({
  id: t.id,
  title: todoTitle(t.title),
  href: todoHref(t),
  type: t.type,
  agent: t.agent,
  urgent: t.priority === 'critical',
  createdAt: t.createdAt,
});

/**
 * Everything waiting for a look, in groups. A to-do that repeats what a
 * seller's own card already says is left out: one job, one place.
 */
export async function loadToReview() {
  return groupTodayActions(await openTodos()).map((g) => {
    const rows = rowsTogether(g.items.map(toRow));
    return {
      key: g.key,
      label: g.label,
      rows,
      // Counted in lines, like the number beside it.
      urgent: rows.filter((r) => r.urgent).length,
      /** The ones "Clear all" would take off, so nothing goes unseen. */
      ids: g.items.map((t) => ({ id: t.id, type: t.type })),
    };
  });
}

/**
 * The same groups for the To do page. What another page deals with is one
 * line that goes there, and the rest come whole, to read and tick off here.
 */
export async function loadTodos() {
  return groupTodayActions(await openTodos()).map((g) => ({
    key: g.key,
    label: g.label,
    elsewhere: rowsTogether(
      g.items.filter((t) => todoPlace(t) !== null).map(toRow)
    ),
    here: g.items.filter((t) => todoPlace(t) === null),
  }));
}

const OPEN = [
  'new_lead',
  'contacted',
  'valuation',
  'offer_made',
  'under_offer',
] as const;

/** The scout's finds and the few numbers, for the closed rows. */
export async function loadBackground(now: Date = new Date()) {
  const dayAgo = new Date(now.getTime() - 24 * HOUR);
  const since = { createdAt: { gte: dayAgo } };
  const none = () => 0;
  const [overnight, shortlisted, enquiries, scouted, replies, deals] =
    await Promise.all([
      database.scoutLead
        .count({
          where: {
            ...since,
            verdict: { in: ['STRONG', 'VIABLE'] },
            status: 'new',
          },
        })
        .catch(none),
      database.scoutLead
        .count({ where: { status: 'shortlisted' } })
        .catch(none),
      database.quoteRequest.count({ where: since }).catch(none),
      database.scoutLead.count({ where: since }).catch(none),
      database.outreachRecipient
        .count({ where: { status: 'replied', updatedAt: { gte: dayAgo } } })
        .catch(none),
      database.deal
        .findMany({
          where: { status: { in: [...OPEN] } },
          select: { askingPricePence: true, ourOfferPence: true },
        })
        .catch(() => []),
    ]);
  return {
    overnight,
    shortlisted,
    enquiries,
    scouted,
    replies,
    openSellers: deals.length,
    pipelinePence: deals.reduce(
      (sum, d) => sum + (d.ourOfferPence ?? d.askingPricePence ?? 0),
      0
    ),
  };
}

/** True before the first enquiry ever, so Home can say what to expect. */
export const noSellerYet = (): Promise<boolean> =>
  database.deal
    .count({ take: 1 })
    .then((n) => n === 0)
    .catch(() => false);
