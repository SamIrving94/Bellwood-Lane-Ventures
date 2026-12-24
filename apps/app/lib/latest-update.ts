import { database } from '@repo/database';
import { ukMobileE164 } from '@repo/sms';
import type { DoNowItem } from './do-now';
import { previewLine } from './inbox-thread';

/**
 * The last thing that happened with a seller, as one plain line for their
 * "Do now" card (founder, 24 Dec 2026: "on the card we want to say the
 * latest update with them"). Read from the texts, both email logs and the
 * card's own log. Built by code from real rows, never by a model.
 */

export type LatestUpdate = {
  text: string;
  /** Null when nothing has happened yet. */
  at: Date | null;
  /** They wrote and nobody has answered. */
  needsReply: boolean;
};

export type UpdateEvent = { at: Date } & (
  | {
      kind: 'text' | 'email';
      direction: string;
      body: string | null;
      failed: boolean;
    }
  | { kind: 'log'; action: string; detail: string | null }
);

/** Log lines that say something happened with the seller. The rest (stage
 * moves, valuations, legal steps) is about us, not them. */
export const LOG_ACTIONS = [
  'contact',
  'note',
  'call_booked',
  'call_cancelled',
  'enquiry_linked',
];

const quote = (body: string | null) => {
  const line = previewLine(body);
  return line.length > 90 ? `${line.slice(0, 90).trimEnd()}…` : line;
};

function describe(e: UpdateEvent): Omit<LatestUpdate, 'at'> {
  if (e.kind === 'log') {
    const detail = (e.detail ?? '').trim();
    const text =
      {
        // The stored detail carries a raw timestamp, so say it plainly.
        call_booked: 'They booked a call.',
        call_cancelled: 'They cancelled their call.',
        enquiry_linked: 'They sent another enquiry.',
        note: `Note: ${quote(detail)}`,
      }[e.action] ?? `${detail}.`;
    return { text, needsReply: false };
  }
  const verb = e.kind === 'text' ? 'texted' : 'emailed';
  if (e.direction === 'inbound') {
    const words = quote(e.body);
    return {
      text: words ? `They ${verb}: “${words}”` : `They ${verb}.`,
      needsReply: true,
    };
  }
  return {
    text: e.failed
      ? `Our ${e.kind} did not arrive.`
      : `We ${verb}. No reply yet.`,
    needsReply: false,
  };
}

/** The newest event in words. */
export function latestUpdate(events: UpdateEvent[]): LatestUpdate {
  let newest: UpdateEvent | null = null;
  for (const e of events) {
    // sendText logs "Text sent" beside the text itself: the text says more.
    if (e.kind === 'log' && e.detail === 'Text sent') {
      continue;
    }
    if (!newest || e.at > newest.at) {
      newest = e;
    }
  }
  return newest
    ? { ...describe(newest), at: newest.at }
    : { text: 'No contact yet.', at: null, needsReply: false };
}

type Seller = {
  id: string;
  sellerPhone: string | null;
  sellerEmail: string | null;
};

export type DoNowEntry = DoNowItem & { update: LatestUpdate | null };

/** Sellers waiting for an answer first; otherwise the order is unchanged. */
export function repliesFirst(entries: DoNowEntry[]): DoNowEntry[] {
  return [...entries].sort(
    (a, b) =>
      Number(b.update?.needsReply ?? false) -
      Number(a.update?.needsReply ?? false)
  );
}

/**
 * Adds the latest update to each "Do now" seller. A source that cannot be
 * read is logged and leaves the line off: "No contact yet" must never be
 * said because a read failed.
 */
export async function withLatestUpdates(
  items: DoNowItem[]
): Promise<DoNowEntry[]> {
  const ids = items.map((i) => i.card.id);
  if (ids.length === 0) {
    return [];
  }
  const inIds = { in: ids };
  const events = new Map<string, UpdateEvent[]>();
  const add = (dealId: string | null, e: UpdateEvent) => {
    if (dealId) {
      events.set(dealId, [...(events.get(dealId) ?? []), e]);
    }
  };

  // A conversation is not always joined to its card, so match on the
  // seller's own number and email too, as the card's chat does.
  const sellers: Seller[] | null = await database.deal
    .findMany({
      where: { id: inIds },
      select: { id: true, sellerPhone: true, sellerEmail: true },
    })
    .catch(() => null);
  if (!sellers) {
    return items.map((i) => ({ ...i, update: null }));
  }
  const group = (key: (s: Seller) => string | null) => {
    const out = new Map<string, string[]>();
    for (const s of sellers) {
      const k = key(s);
      if (k) {
        out.set(k, [...(out.get(k) ?? []), s.id]);
      }
    }
    return out;
  };
  const byPhone = group((s) => ukMobileE164(s.sellerPhone));
  const byEmail = group((s) => s.sellerEmail?.trim().toLowerCase() || null);

  const texts = async () => {
    const threads = await database.smsThread.findMany({
      where: {
        OR: [{ dealId: inIds }, { phone: { in: [...byPhone.keys()] } }],
      },
      select: { id: true, dealId: true, phone: true },
    });
    const dealsOf = new Map(
      threads.map((t) => [
        t.id,
        new Set([
          ...(byPhone.get(t.phone) ?? []),
          ...(t.dealId ? [t.dealId] : []),
        ]),
      ])
    );
    const rows = await database.smsMessage.findMany({
      // Blocked texts were held by a rule and never went out.
      where: {
        threadId: { in: [...dealsOf.keys()] },
        status: { not: 'blocked' },
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['threadId'],
      select: {
        threadId: true,
        direction: true,
        body: true,
        status: true,
        createdAt: true,
      },
    });
    for (const r of rows) {
      for (const dealId of dealsOf.get(r.threadId) ?? []) {
        add(dealId, {
          kind: 'text',
          direction: r.direction,
          body: r.body,
          failed: ['failed', 'undelivered'].includes(r.status),
          at: r.createdAt,
        });
      }
    }
  };
  const gmail = async () => {
    const rows = await database.dealEmail.findMany({
      where: { dealId: inIds, removedAt: null },
      orderBy: { sentAt: 'desc' },
      distinct: ['dealId'],
      select: {
        dealId: true,
        direction: true,
        replyText: true,
        bodyText: true,
        sentAt: true,
      },
    });
    for (const r of rows) {
      add(r.dealId, {
        kind: 'email',
        direction: r.direction,
        body: r.replyText ?? r.bodyText,
        failed: false,
        at: r.sentAt,
      });
    }
  };
  const inbox = async () => {
    const rows = await database.emailMessage.findMany({
      where: {
        OR: [{ dealId: inIds }, { counterparty: { in: [...byEmail.keys()] } }],
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['dealId', 'counterparty'],
      select: {
        dealId: true,
        counterparty: true,
        direction: true,
        textBody: true,
        deliveryStatus: true,
        createdAt: true,
      },
    });
    for (const r of rows) {
      const dealIds = new Set([
        ...(byEmail.get(r.counterparty) ?? []),
        ...(r.dealId ? [r.dealId] : []),
      ]);
      for (const dealId of dealIds) {
        add(dealId, {
          kind: 'email',
          direction: r.direction,
          body: r.textBody,
          failed:
            r.deliveryStatus === 'bounced' || r.deliveryStatus === 'failed',
          at: r.createdAt,
        });
      }
    }
  };
  const log = async () => {
    const rows = await database.dealActivity.findMany({
      where: { dealId: inIds, action: { in: LOG_ACTIONS } },
      orderBy: { createdAt: 'desc' },
      select: { dealId: true, action: true, detail: true, createdAt: true },
    });
    for (const r of rows) {
      add(r.dealId, {
        kind: 'log',
        action: r.action,
        detail: r.detail,
        at: r.createdAt,
      });
    }
  };

  const reads = await Promise.allSettled([texts(), gmail(), inbox(), log()]);
  let complete = true;
  for (const r of reads) {
    if (r.status === 'rejected') {
      complete = false;
      console.warn('[latest-update] a source could not be read', r.reason);
    }
  }
  return repliesFirst(
    items.map((i) => {
      const own = events.get(i.card.id) ?? [];
      return { ...i, update: complete ? latestUpdate(own) : null };
    })
  );
}
