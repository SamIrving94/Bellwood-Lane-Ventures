import { randomBytes, timingSafeEqual } from 'node:crypto';
import { bookCallOnCard, cancelCallOnCard } from '@repo/database/booked-call';
import type { Prisma, PrismaClient } from '@repo/database/generated/client';
import {
  CLOSED_DEAL_STATUSES,
  cardOfQuote,
  ensureDealForQuote,
} from '@repo/database/pipeline';
import { isAnyTime, isViewingStep } from '@repo/database/steps';
import { ensureTrackToken } from '@repo/database/track-token';
import { SMS_SETTINGS_KEY, backOnFrom } from './away';
import {
  BOOKING_HOURS_KEY,
  type BookingHours,
  type Busy,
  CALL_MINUTES,
  type Diary,
  callTimeWords,
  freeTimes,
  parseBookingHours,
} from './slots';

/**
 * Calls sellers book from the hours set in the app (Sam, 27 Dec 2026).
 *
 * Two people have to say yes. The seller picks a time and it is HELD for
 * them. Then one of us confirms it, from a text, a link or the seller's
 * page. Only then is the seller told it is fixed, and only then does it go
 * in the calendar.
 *
 * Everything here is the database's side. Texts, alerts and the calendar
 * are done from the record this leaves, by apps/api (_lib/booked-calls.ts):
 * the public site has none of those keys, and a message that fails is tried
 * again a minute later. The client is passed in, so it runs in tests.
 */

type Db = PrismaClient;

const RECORD_PREFIX = 'booking.call:';
const recordKey = (dealId: string) => `${RECORD_PREFIX}${dealId}`;

const MINUTE_MS = 60 * 1000;
/** A viewing takes the time to get there, look round and get back. */
const BEFORE_VIEWING = 60 * MINUTE_MS;
const AFTER_VIEWING = 90 * MINUTE_MS;

export type CallStatus = 'held' | 'confirmed' | 'declined' | 'cancelled';

/** One seller's booked call, and who has been told what about it. */
export type CallRecord = {
  /** When the call is, as ISO text. */
  at: string;
  status: CallStatus;
  heldAt: string;
  /** Changes with every write (updateCall). */
  rev: string;
  /** Opens our own confirm page. Never shown to a seller. */
  secret: string;
  /** Both phones buzzed for it. */
  buzzedAt?: string;
  /** We texted our own person to confirm it, and once more. */
  askedAt?: string;
  remindedAt?: string;
  /** The seller has been told yes or no. */
  answerTold?: boolean;
  /** In the Google calendar. */
  eventId?: string;
  /** Google said no, this many times. */
  calendarTries?: number;
};

export type StoredCall = { dealId: string; record: CallRecord };

const asRecord = (value: unknown): CallRecord | null => {
  const v = value as Partial<CallRecord> | null;
  return v && typeof v.at === 'string' && typeof v.secret === 'string'
    ? (v as CallRecord)
    : null;
};

const newRev = () => randomBytes(6).toString('hex');

const json = (record: CallRecord) => record as unknown as Prisma.InputJsonValue;

export async function readCall(
  db: Pick<Db, 'setting'>,
  dealId: string
): Promise<StoredCall | null> {
  const row = await db.setting.findUnique({
    where: { key: recordKey(dealId) },
  });
  const record = asRecord(row?.value);
  return record && { dealId, record };
}

/** Every call somebody still has something to do about. */
export async function readCalls(
  db: Pick<Db, 'setting'>
): Promise<StoredCall[]> {
  const rows = await db.setting.findMany({
    where: { key: { startsWith: RECORD_PREFIX } },
    orderBy: { createdAt: 'asc' },
  });
  return rows.flatMap((row) => {
    const record = asRecord(row.value);
    return record
      ? [{ dealId: row.key.slice(RECORD_PREFIX.length), record }]
      : [];
  });
}

/**
 * Change a record, only if nobody has since it was read. Two jobs running at
 * once would otherwise both send the same text. Written as SQL because
 * Prisma's updateMany looks first and writes second, which let both through.
 */
export async function updateCall(
  db: Pick<Db, '$executeRaw'>,
  call: StoredCall,
  change: Partial<CallRecord>
): Promise<StoredCall | null> {
  const { dealId } = call;
  const record = { ...call.record, ...change, rev: newRev() };
  const count = await db.$executeRaw`
    UPDATE "Setting"
    SET "value" = ${JSON.stringify(record)}::jsonb, "updatedAt" = now()
    WHERE "key" = ${recordKey(dealId)}
      AND "value"->>'rev' = ${call.record.rev}`;
  return count === 1 ? { dealId, record } : null;
}

export async function forgetCall(
  db: Pick<Db, 'setting'>,
  dealId: string
): Promise<void> {
  await db.setting.deleteMany({ where: { key: recordKey(dealId) } });
}

async function settingValue(
  db: Pick<Db, 'setting'>,
  key: string
): Promise<unknown> {
  return (await db.setting.findUnique({ where: { key } }))?.value ?? null;
}

export const getBookingHours = async (
  db: Pick<Db, 'setting'>
): Promise<BookingHours> =>
  parseBookingHours(await settingValue(db, BOOKING_HOURS_KEY));

const around = (at: Date, before: number, after: number): Busy => ({
  from: new Date(at.getTime() - before),
  to: new Date(at.getTime() + after),
});

/** The hours, and everything already promised to somebody. */
export async function loadDiary(
  db: Pick<Db, 'setting' | 'deal'>,
  /** This seller's own call does not stop them moving it. */
  exceptDealId: string | null = null,
  now: Date = new Date()
): Promise<Diary> {
  const hours = await getBookingHours(db);
  if (!hours.on) {
    return { hours, busy: [], backOn: null };
  }
  const since = new Date(now.getTime() - AFTER_VIEWING);
  const [sms, deals] = await Promise.all([
    settingValue(db, SMS_SETTINGS_KEY),
    db.deal.findMany({
      where: {
        status: { notIn: CLOSED_DEAL_STATUSES },
        OR: [
          { calendlyEventAt: { gte: since } },
          { plan: { is: { nextStepAt: { gte: since } } } },
        ],
      },
      select: {
        id: true,
        calendlyEventAt: true,
        plan: { select: { nextStepAt: true, nextStepNote: true } },
      },
    }),
  ]);
  const call = CALL_MINUTES * MINUTE_MS;
  const busy = deals.flatMap(({ id, calendlyEventAt, plan }) => {
    const out: Busy[] = [];
    const own = id === exceptDealId;
    if (calendlyEventAt && !own) {
      out.push(around(calendlyEventAt, 0, call));
    }
    const step = plan?.nextStepAt;
    const theirCall = own && step?.getTime() === calendlyEventAt?.getTime();
    if (step && !theirCall && !isAnyTime(plan?.nextStepNote)) {
      out.push(
        isViewingStep(plan?.nextStepNote)
          ? around(step, BEFORE_VIEWING, AFTER_VIEWING)
          : around(step, 0, call)
      );
    }
    return out;
  });
  return { hours, busy, backOn: backOnFrom(sms) };
}

/** `taken`: gone, or never on offer. `closed`: we are not buying this one. */
export type BookResult = 'ok' | 'taken' | 'closed';

/** Any number: only two bookings with the SAME one wait for each other. */
const BOOKING_LOCK = 270_226;

/** Hold a time for a seller. Two sellers can never hold the same one. */
export async function bookCall(
  db: Db,
  dealId: string,
  at: Date,
  now: Date = new Date()
): Promise<BookResult> {
  return await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${BOOKING_LOCK})`;
    const deal = await tx.deal.findUnique({
      where: { id: dealId },
      select: { status: true, calendlyEventAt: true },
    });
    if (!deal || CLOSED_DEAL_STATUSES.includes(deal.status)) {
      return 'closed';
    }
    const before = await readCall(tx, dealId);
    const live = liveCall(before, deal.calendlyEventAt);
    if (live && live.record.at === at.toISOString()) {
      return 'ok';
    }
    const free = freeTimes(await loadDiary(tx, dealId, now), now);
    if (!free.some((t) => t.getTime() === at.getTime())) {
      return 'taken';
    }
    await bookCallOnCard(tx, dealId, { at, moved: live !== null, now });
    const record: CallRecord = {
      at: at.toISOString(),
      status: 'held',
      heldAt: now.toISOString(),
      rev: newRev(),
      secret: randomBytes(18).toString('base64url'),
      // Still in the calendar at the old time: the job takes it out.
      eventId: before?.record.eventId,
    };
    await tx.setting.upsert({
      where: { key: recordKey(dealId) },
      create: { key: recordKey(dealId), value: json(record) },
      update: { value: json(record) },
    });
    return 'ok';
  });
}

/** The booked call, if it still stands and nobody has moved it by hand. */
export function liveCall(
  call: StoredCall | null,
  onCard: Date | null
): StoredCall | null {
  const stands =
    call?.record.status === 'held' || call?.record.status === 'confirmed';
  return call && stands && onCard?.toISOString() === call.record.at
    ? call
    : null;
}

/** The seller calls it off. */
export async function cancelCall(db: Db, dealId: string): Promise<boolean> {
  const call = await callOf(db, dealId);
  if (!call || !(await updateCall(db, call, { status: 'cancelled' }))) {
    return false;
  }
  await cancelCallOnCard(db, dealId);
  return true;
}

/** This seller's live call. */
export async function callOf(
  db: Db,
  dealId: string
): Promise<StoredCall | null> {
  const [call, deal] = await Promise.all([
    readCall(db, dealId),
    db.deal.findUnique({
      where: { id: dealId },
      select: { calendlyEventAt: true },
    }),
  ]);
  return liveCall(call, deal?.calendlyEventAt ?? null);
}

/** One of us says yes, or that they can't do it. False: it is gone. */
export async function answerCall(
  db: Db,
  dealId: string,
  answer: 'yes' | 'no',
  opts: {
    /** The time they were looking at. A call moved since needs a new look. */
    at?: string;
    userId?: string | null;
  } = {}
): Promise<boolean> {
  const call = await callOf(db, dealId);
  if (!call || (opts.at && opts.at !== call.record.at)) {
    return false;
  }
  const yes = answer === 'yes';
  if (yes && call.record.status === 'confirmed') {
    return true;
  }
  const saved = await updateCall(db, call, {
    status: yes ? 'confirmed' : 'declined',
    answerTold: false,
  });
  if (!saved) {
    return false;
  }
  const when = callTimeWords(new Date(call.record.at));
  if (yes) {
    await db.dealActivity.create({
      data: {
        dealId,
        action: 'call_confirmed',
        detail: `Call confirmed: ${when}`,
        userId: opts.userId ?? null,
      },
    });
  } else {
    await cancelCallOnCard(db, dealId, {
      ours: `We can't do the call on ${when}`,
      userId: opts.userId ?? null,
    });
  }
  return true;
}

/** Our own confirm page: the card, and a secret only we were sent. */
export const answerKey = (call: StoredCall): string =>
  `${call.dealId}.${call.record.secret}`;

export async function callByKey(
  db: Db,
  key: string
): Promise<StoredCall | null> {
  const [dealId, secret = ''] = key.split('.');
  const call = dealId ? await readCall(db, dealId) : null;
  if (!call) {
    return null;
  }
  const a = Buffer.from(secret);
  const b = Buffer.from(call.record.secret);
  return a.length === b.length && timingSafeEqual(a, b) ? call : null;
}

/** The card a seller's secret link is for. Null: no such link. */
export async function dealOfToken(
  db: Db,
  token: string
): Promise<string | null> {
  const row = await db.trackToken.findUnique({
    where: { token },
    select: { dealId: true, quoteRequestId: true },
  });
  if (row?.dealId || !row?.quoteRequestId) {
    return row?.dealId ?? null;
  }
  const { quoteRequestId } = row;
  return (
    (await cardOfQuote(db, quoteRequestId)) ??
    (await ensureDealForQuote(db, quoteRequestId)).dealId
  );
}

/** The seller's booking page. */
export async function bookingPageOf(
  db: Db,
  who: { dealId?: string; quoteRequestId?: string },
  webUrl: string
): Promise<string> {
  const { token } = await ensureTrackToken(db, who);
  return `${webUrl}/call/${token}`;
}
