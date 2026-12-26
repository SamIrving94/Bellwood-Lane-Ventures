import { database } from '@repo/database';
import { SIGNED_OFFER_NOTIFIER } from '@repo/deal-updates/src/constants';
import { sellerCopies } from './seller-todos';
import {
  NOT_ON_TODAY,
  type TodoRow,
  groupTodayActions,
  rowsTogether,
} from './today-groups';
import { todoHref, todoPlace } from './todo-links';
import { todoTitle } from './todo-words';
import { howLong } from './uk-time';

/**
 * What Home shows under the list of sellers: offers with a deadline, and
 * the things that can wait. None of it is in the number at the top, which
 * counts sellers and nothing else (needs-you-queries.ts).
 */

const HOUR = 60 * 60 * 1000;
/** An agent who sends a home is promised a signed offer in this long. */
const OFFER_HOURS = 24;

export type OfferDue = {
  quoteId: string;
  address: string;
  /** "Smith & Co, Jo Smith". */
  who: string;
  /** "Due in 5 hours" or "3 hours late". */
  due: string;
  late: boolean;
};

/** Agents from the last two days whose signed offer has not gone out. */
export async function loadOffersDue(
  now: Date = new Date()
): Promise<OfferDue[]> {
  const quotes = await database.quoteRequest
    .findMany({
      where: {
        source: 'agent_quick_form',
        createdAt: { gte: new Date(now.getTime() - 2 * OFFER_HOURS * HOUR) },
        status: { in: ['quoted', 'processing'] },
        dealUpdates: {
          none: { kind: 'offer_sent', notifiedBy: SIGNED_OFFER_NOTIFIER },
        },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        address: true,
        postcode: true,
        firmName: true,
        contactName: true,
        createdAt: true,
      },
    })
    .catch((err) => {
      console.error('[home] offers due could not be read', err);
      return [];
    });
  return quotes.map((q) => {
    const deadline = new Date(q.createdAt.getTime() + OFFER_HOURS * HOUR);
    const late = deadline <= now;
    return {
      quoteId: q.id,
      address: `${q.address}, ${q.postcode}`,
      who: [q.firmName, q.contactName].filter(Boolean).join(', '),
      due: late
        ? `${howLong(deadline, now)} late`
        : `Due in ${howLong(now, deadline)}`,
      late,
    };
  });
}

const quoteIdOf = (metadata: unknown): string | null => {
  const id =
    metadata && typeof metadata === 'object'
      ? (metadata as { quoteRequestId?: unknown }).quoteRequestId
      : null;
  return typeof id === 'string' ? id : null;
};

/** Every open to-do but the copies of what a seller's own card says. */
async function openTodos(offerQuoteIds: string[]) {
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
  const offers = new Set(offerQuoteIds);
  return todos.filter(
    (t) => !(copies.has(t.id) || offers.has(quoteIdOf(t.metadata) ?? ''))
  );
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
 * seller's own card already says is left out, and so is one for an offer
 * already shown above: one job, one place.
 */
export async function loadToReview(offerQuoteIds: string[]) {
  return groupTodayActions(await openTodos(offerQuoteIds)).map((g) => {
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
  const offers = await loadOffersDue();
  const open = await openTodos(offers.map((o) => o.quoteId));
  return groupTodayActions(open).map((g) => ({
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
