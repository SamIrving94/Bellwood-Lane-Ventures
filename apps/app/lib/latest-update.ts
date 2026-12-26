import { database } from '@repo/database';
import { SELLER_MESSAGE, SELLER_RANG } from '@repo/database/pipeline';
import { ukMobileE164 } from '@repo/sms';
import { previewLine } from './inbox-thread';
import { type NeedCard, type WroteBy, saidOnlyStop } from './needs-you';

/**
 * What last happened with a seller, as one plain line for their card
 * (founder, 24 Dec 2026: "on the card we want to say the latest update with
 * them"). Read from the texts, both email logs and the card's own log. Built
 * by code from real rows, never by a model.
 */

export type LatestUpdate = {
  text: string;
  /** Null when nothing has happened yet. */
  at: Date | null;
};

/** The last thing THEY sent or did: what a waiting seller's card shows. */
export type TheirWords = {
  by: WroteBy;
  text: string;
  at: Date;
  /** An automatic message went back since. A person still has to answer. */
  autoReplied: boolean;
};

export type UpdateEvent = { at: Date } & (
  | {
      kind: 'text' | 'email';
      direction: string;
      body: string | null;
      failed: boolean;
      /** Sent by the app, not typed by one of us. */
      auto: boolean;
      /** Who wrote it, when it was not the seller: their solicitor, say. */
      from: string | null;
    }
  | { kind: 'log'; action: string; detail: string | null }
);

/** Log lines that say something happened with the seller. The rest (stage
 * moves, valuations, legal steps) is about us, not them. */
const LOG_ACTIONS = [
  'contact',
  'note',
  'call_booked',
  'call_cancelled',
  'enquiry_linked',
  SELLER_MESSAGE,
];

const LAST_BIT = /[\s,;:]+\S*$/;

/** A whole text fits, so it can be read and answered without opening it. */
const THEIR_WORDS = 420;

/** Their words, cut between two words when there are too many. */
const quote = (body: string | null, max: number) => {
  const line = previewLine(body, max + 1);
  return line.length > max
    ? `${line.slice(0, max + 1).replace(LAST_BIT, '')}…`
    : line;
};

/** STOP waits for no answer, so it never stands in for a message that does. */
const isStop = (e: UpdateEvent): boolean =>
  e.kind === 'text' &&
  e.direction === 'inbound' &&
  e.body !== null &&
  saidOnlyStop(e.body);

/** What they did, when the event is theirs. Null when it is ours. */
function fromThem(e: UpdateEvent): Omit<TheirWords, 'autoReplied'> | null {
  if (e.kind === 'log') {
    const detail = e.detail ?? '';
    if (e.action === SELLER_MESSAGE) {
      return { by: 'form', text: `“${quote(detail, THEIR_WORDS)}”`, at: e.at };
    }
    if (e.action === 'enquiry_linked') {
      return { by: 'form', text: 'They sent another enquiry.', at: e.at };
    }
    if (e.action === 'call_booked') {
      return { by: 'form', text: 'They booked a call.', at: e.at };
    }
    if (e.action === 'call_cancelled') {
      return { by: 'form', text: 'They cancelled their call.', at: e.at };
    }
    return e.action === 'contact' && detail.startsWith(SELLER_RANG)
      ? { by: 'call', text: 'They rang the Kept number.', at: e.at }
      : null;
  }
  if (e.direction !== 'inbound' || isStop(e)) {
    return null;
  }
  const words = quote(e.body, THEIR_WORDS);
  const said = words ? `“${words}”` : `They sent ${aMessage(e.kind)}.`;
  return {
    by: e.kind,
    text: words && e.from ? `${e.from}: ${said}` : said,
    at: e.at,
  };
}

const aMessage = (kind: 'text' | 'email') =>
  kind === 'text' ? 'a text' : 'an email';

function describe(e: UpdateEvent): string {
  if (e.kind === 'log') {
    const detail = (e.detail ?? '').trim();
    if (e.action === 'contact' && !detail.startsWith(SELLER_RANG)) {
      return `${detail}.`;
    }
    if (e.action === 'note') {
      return `Note: ${quote(detail, 90)}`;
    }
    return fromThem(e)?.text ?? `${detail}.`;
  }
  if (isStop(e)) {
    return 'They said STOP to texts.';
  }
  const verb = e.kind === 'text' ? 'texted' : 'emailed';
  if (e.direction === 'inbound') {
    const words = quote(e.body, 90);
    const who = e.from ?? 'They';
    return words ? `${who} ${verb}: “${words}”` : `${who} ${verb}.`;
  }
  return e.failed
    ? `Our ${e.kind} did not arrive.`
    : `We ${verb}. No reply yet.`;
}

const newestOf = (events: UpdateEvent[]): UpdateEvent | null =>
  events.reduce<UpdateEvent | null>(
    (newest, e) => (!newest || e.at > newest.at ? e : newest),
    null
  );

/** The newest event in words. */
export function latestUpdate(events: UpdateEvent[]): LatestUpdate {
  const newest = newestOf(
    // "Text sent" is logged beside the text itself, and the text says more.
    events.filter(
      (e) =>
        !(
          e.kind === 'log' &&
          (e.detail === 'Text sent' || e.detail === 'Email sent')
        )
    )
  );
  return newest
    ? { text: describe(newest), at: newest.at }
    : { text: 'No contact yet.', at: null };
}

/** The newest thing from them, whatever we have sent since. */
export function theirLastWords(events: UpdateEvent[]): TheirWords | null {
  const newest = newestOf(events.filter((e) => fromThem(e) !== null));
  const theirs = newest && fromThem(newest);
  if (!theirs) {
    return null;
  }
  const autoReplied = events.some(
    (e) => e.kind !== 'log' && e.auto && !e.failed && e.at > theirs.at
  );
  return { ...theirs, autoReplied };
}

const TIMES = ['', 'once', 'twice', 'three times'];
const TRIED: [string, string[]][] = [
  ['rang', ['Called, no answer']],
  ['texted', ['Text sent']],
  ['used WhatsApp', ['Opened WhatsApp']],
  ['emailed', ['Email sent', 'Opened email']],
];

/** "Rang twice, texted once. No reply." for a seller we could not reach. */
export function triedLine(events: UpdateEvent[], since: Date): string | null {
  const parts: string[] = [];
  for (const [verb, details] of TRIED) {
    const n = events.filter(
      (e) =>
        e.kind === 'log' &&
        e.at >= since &&
        e.detail !== null &&
        details.includes(e.detail)
    ).length;
    if (n > 0) {
      parts.push(`${verb} ${TIMES[n] ?? `${n} times`}`);
    }
  }
  const line = parts.join(', ');
  return line
    ? `${line.charAt(0).toUpperCase()}${line.slice(1)}. No reply.`
    : null;
}

type Seller = Pick<NeedCard, 'id' | 'sellerPhone' | 'sellerEmail'>;

const NO_EMAILS_FROM = /^(no-?reply|mailer-daemon|postmaster)@/i;

/** A name for someone who is not the seller. Null when it is the seller. */
export function otherSender(
  row: { fromEmail: string; fromName: string | null },
  sellerEmail: string | null
): string | null {
  const from = row.fromEmail.trim().toLowerCase();
  if (!from || from === sellerEmail?.trim().toLowerCase()) {
    return null;
  }
  if (NO_EMAILS_FROM.test(from)) {
    return 'An automatic email';
  }
  return row.fromName?.trim() || from;
}

/**
 * The newest event each way, per source, for these sellers. `complete` is
 * false when a source could not be read: "No contact yet" must never be
 * said because a read failed.
 */
export async function loadUpdates(
  sellers: Seller[]
): Promise<{ events: Map<string, UpdateEvent[]>; complete: boolean }> {
  const events = new Map<string, UpdateEvent[]>();
  const ids = sellers.map((s) => s.id);
  if (ids.length === 0) {
    return { events, complete: true };
  }
  const inIds = { in: ids };
  const add = (dealId: string | null, e: UpdateEvent) => {
    if (dealId) {
      events.set(dealId, [...(events.get(dealId) ?? []), e]);
    }
  };
  // A conversation is not always joined to its card, so match on the
  // seller's own number and email too, as their thread does.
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
  const emailOf = new Map(sellers.map((s) => [s.id, s.sellerEmail]));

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
      // Blocked texts were held by a rule and never went out. The automatic
      // "no more texts" after a STOP would hide the STOP itself.
      where: {
        threadId: { in: [...dealsOf.keys()] },
        status: { not: 'blocked' },
        OR: [{ template: null }, { template: { not: 'stopConfirm' } }],
      },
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
    for (const r of rows) {
      for (const dealId of dealsOf.get(r.threadId) ?? []) {
        add(dealId, {
          kind: 'text',
          direction: r.direction,
          body: r.body,
          failed: ['failed', 'undelivered'].includes(r.status),
          auto: r.direction === 'outbound' && r.author !== 'person',
          from: null,
          at: r.createdAt,
        });
      }
    }
  };
  const gmail = async () => {
    const rows = await database.dealEmail.findMany({
      where: { dealId: inIds, removedAt: null },
      orderBy: { sentAt: 'desc' },
      distinct: ['dealId', 'direction'],
      select: {
        dealId: true,
        direction: true,
        fromEmail: true,
        fromName: true,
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
        auto: false,
        from:
          r.direction === 'inbound'
            ? otherSender(r, emailOf.get(r.dealId ?? '') ?? null)
            : null,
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
      distinct: ['dealId', 'counterparty', 'direction'],
      select: {
        dealId: true,
        counterparty: true,
        direction: true,
        textBody: true,
        sentBy: true,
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
          auto: r.direction === 'outbound' && r.sentBy === null,
          from:
            r.direction === 'inbound'
              ? otherSender(
                  { fromEmail: r.counterparty, fromName: null },
                  emailOf.get(dealId) ?? null
                )
              : null,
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
  const failed = reads.filter((r) => r.status === 'rejected');
  for (const f of failed) {
    console.warn('[latest-update] a source could not be read', f);
  }
  return { events, complete: failed.length === 0 };
}
