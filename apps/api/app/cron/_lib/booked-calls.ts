import {
  type CallRecord,
  type StoredCall,
  answerCall,
  answerKey,
  bookCall,
  bookingPageOf,
  forgetCall,
  getBookingHours,
  liveCall,
  loadDiary,
  readCall,
  readCalls,
  updateCall,
} from '@repo/calendly/calls';
import {
  CALL_MINUTES,
  callTimeWords,
  freeTimes,
  timesToOffer,
} from '@repo/calendly/slots';
import { webUrl } from '@repo/calendly/web-url';
import { database } from '@repo/database';
import { firstName } from '@repo/database/person-name';
import { CLOSED_DEAL_STATUSES } from '@repo/database/pipeline';
import { putCallInCalendar, takeCallOutOfCalendar } from '@repo/google';
import { log } from '@repo/observability/log';
import { notifyDeal, outwardCode } from '@repo/push';
import {
  type CallOffer,
  inSendingHours,
  isFromUs,
  textCallAnswer,
  textUs,
  yesOrNo,
} from '@repo/sms';

/**
 * Everything that has to be SAID about a call a seller booked (Sam, 27 Dec
 * 2026: "Ant receives a text notifying of a call to confirm himself, and
 * then it logs in his calendar").
 *
 * The seller's page and the texts only leave a record (@repo/calendly/calls).
 * This reads the records and does what is still missing: buzz us, text us,
 * ask once more, put it in the calendar, tell the seller yes or no. Each
 * thing is marked done BEFORE it is done, so two runs at once never send it
 * twice. Runs every minute, and straight after a text that changed one.
 *
 * Logs carry card ids only.
 */

const MINUTE_MS = 60_000;
const ASK_AGAIN_MS = 2 * 60 * MINUTE_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;
const CALENDAR_TRIES = 5;

type Seller = {
  sellerName: string | null;
  sellerPhone: string | null;
  postcode: string;
};

/** "Jo in NG5", in a text to our own phone. */
const whoWords = (s: Seller): string => {
  const area = outwardCode(s.postcode);
  return `${firstName(s.sellerName) ?? 'A seller'}${area ? ` in ${area}` : ''}`;
};

const whenWords = (call: StoredCall) => callTimeWords(new Date(call.record.at));

const confirmUrl = (call: StoredCall) =>
  `${webUrl()}/call/confirm/${answerKey(call)}`;

const cardUrl = (dealId: string) =>
  `${(process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '')}/deals/${dealId}`;

/** What the texts about a call need: the seller's page, and who rings. */
const pageFor = async (dealId: string) => ({
  link: await bookingPageOf(database, { dealId }, webUrl()),
  caller: (await getBookingHours(database)).hostName,
});

const mark = (call: StoredCall, change: Partial<CallRecord>) =>
  updateCall(database, call, change);

async function outOfCalendar(call: StoredCall): Promise<StoredCall | null> {
  const { eventId } = call.record;
  if (!eventId) {
    return call;
  }
  await takeCallOutOfCalendar(eventId);
  return await mark(call, { eventId: undefined });
}

async function intoCalendar(
  call: StoredCall,
  seller: Seller
): Promise<StoredCall | null> {
  const tries = call.record.calendarTries ?? 0;
  if (call.record.eventId || tries >= CALENDAR_TRIES) {
    return call;
  }
  const claimed = await mark(call, { calendarTries: tries + 1 });
  if (!claimed) {
    return null;
  }
  try {
    const done = await putCallInCalendar({
      at: new Date(call.record.at),
      minutes: CALL_MINUTES,
      who: [seller.sellerName ?? 'A seller', seller.postcode.trim()]
        .filter(Boolean)
        .join(', '),
      phone: seller.sellerPhone,
      cardUrl: cardUrl(call.dealId),
    });
    return done.skipped
      ? claimed
      : await mark(claimed, { eventId: done.eventId });
  } catch (err) {
    log.warn('booked-calls: calendar failed', {
      dealId: call.dealId,
      err: String(err),
    });
    return claimed;
  }
}

async function tellSeller(
  call: StoredCall,
  key: 'confirmed' | 'cantMake'
): Promise<StoredCall | null> {
  const claimed = await mark(call, { answerTold: true });
  if (claimed) {
    const sent = await textCallAnswer(database, {
      dealId: call.dealId,
      key,
      at: new Date(call.record.at),
      page: await pageFor(call.dealId),
    });
    if (sent && !sent.ok) {
      log.warn('booked-calls: seller text failed', { dealId: call.dealId });
    }
  }
  return claimed;
}

/** The call is off, or somebody changed it by hand. */
async function finish(
  call: StoredCall,
  seller: Seller,
  now: Date,
  canText: boolean
): Promise<void> {
  const { status, answerTold, askedAt } = call.record;
  const ahead = new Date(call.record.at) > now;
  const wantsText =
    ahead &&
    ((status === 'declined' && !answerTold) ||
      (status === 'cancelled' && askedAt));
  if (wantsText && !canText) {
    return; // At 8 in the morning.
  }
  let left = await outOfCalendar(call);
  if (left && wantsText && status === 'declined') {
    left = await tellSeller(left, 'cantMake');
  }
  if (!left) {
    return;
  }
  await forgetCall(database, call.dealId);
  if (wantsText && status === 'cancelled') {
    await textUs(
      database,
      `Kept: ${whoWords(seller)} cancelled the call on ${whenWords(call)}.`
    );
  }
}

/** Buzz and text us about a call that is waiting for a yes. */
async function askUs(
  start: StoredCall,
  seller: Seller,
  now: Date,
  canText: boolean
): Promise<void> {
  let call = await outOfCalendar(start);
  if (call && !call.record.buzzedAt) {
    call = await mark(call, { buzzedAt: now.toISOString() });
    if (call) {
      await notifyDeal('call_booked', call.dealId);
    }
  }
  if (!(call && canText)) {
    return;
  }
  const { askedAt, remindedAt } = call.record;
  const again =
    askedAt && now.getTime() - new Date(askedAt).getTime() > ASK_AGAIN_MS;
  if (askedAt && (remindedAt || !again)) {
    return;
  }
  const claimed = await mark(
    call,
    askedAt ? { remindedAt: now.toISOString() } : { askedAt: now.toISOString() }
  );
  if (!claimed) {
    return;
  }
  const opening = askedAt ? 'Still waiting for your yes.' : 'New call.';
  const sent = await textUs(
    database,
    `Kept: ${opening} ${whoWords(seller)} picked ${whenWords(call)}. Reply YES or NO. Or look first: ${confirmUrl(call)}`
  );
  if (!sent.ok) {
    log.warn('booked-calls: could not text us', { dealId: call.dealId });
  }
}

/** One call, brought up to date. */
export async function tellAboutCall(
  call: StoredCall,
  now: Date = new Date()
): Promise<void> {
  const seller = await database.deal.findUnique({
    where: { id: call.dealId },
    select: {
      status: true,
      sellerName: true,
      sellerPhone: true,
      postcode: true,
      calendlyEventAt: true,
    },
  });
  if (!seller) {
    await forgetCall(database, call.dealId);
    return;
  }
  const canText = inSendingHours(now);
  const live = CLOSED_DEAL_STATUSES.includes(seller.status)
    ? null
    : liveCall(call, seller.calendlyEventAt);
  if (!live) {
    await finish(call, seller, now, canText);
    return;
  }
  const at = new Date(call.record.at).getTime();
  if (at < now.getTime()) {
    // It stays in the calendar: it happened. The record has done its job.
    if (now.getTime() - at > DAY_MS) {
      await forgetCall(database, call.dealId);
    }
    return;
  }
  if (call.record.status === 'held') {
    await askUs(call, seller, now, canText);
    return;
  }
  const saved = await intoCalendar(call, seller);
  if (saved && canText && !saved.record.answerTold) {
    await tellSeller(saved, 'confirmed');
  }
}

export async function tellAboutCalls(now: Date = new Date()): Promise<number> {
  const calls = await readCalls(database);
  for (const call of calls) {
    try {
      await tellAboutCall(call, now);
    } catch (err) {
      log.warn('booked-calls: failed', {
        dealId: call.dealId,
        err: String(err),
      });
    }
  }
  return calls.length;
}

/**
 * YES or NO from our own phone. False when it is not one, or not from us:
 * then it is an ordinary text and goes the ordinary way.
 */
export async function answeredByUs(
  from: string,
  body: string
): Promise<boolean> {
  const answer = yesOrNo(body);
  if (!(answer && (await isFromUs(database, from)))) {
    return false;
  }
  const waiting = (await readCalls(database)).filter(
    (c) => c.record.status === 'held' && c.record.askedAt
  );
  // With two waiting, "yes" could mean either. Never a guess.
  if (waiting.length > 1) {
    const list = await Promise.all(
      waiting.map(async (c) => {
        const seller = await sellerOf(c.dealId);
        return `${whoWords(seller)}, ${whenWords(c)}: ${confirmUrl(c)}`;
      })
    );
    await textUs(
      database,
      `Kept: ${waiting.length} calls are waiting. Open each one:\n${list.join('\n')}`
    );
    return true;
  }
  const [call] = waiting;
  const done =
    call && (await answerCall(database, call.dealId, answer, call.record));
  if (!done) {
    await textUs(database, 'Kept: no call is waiting for an answer.');
    return true;
  }
  const saved = await readCall(database, call.dealId);
  if (saved) {
    await tellAboutCall(saved);
  }
  await textUs(database, await answerWords(call, answer));
  return true;
}

const sellerOf = async (dealId: string): Promise<Seller> =>
  (await database.deal.findUnique({
    where: { id: dealId },
    select: { sellerName: true, sellerPhone: true, postcode: true },
  })) ?? { sellerName: null, sellerPhone: null, postcode: '' };

/** Says only what really happened. */
async function answerWords(
  call: StoredCall,
  answer: 'yes' | 'no'
): Promise<string> {
  const who = whoWords(await sellerOf(call.dealId));
  if (answer === 'no') {
    return `Kept: OK. We are asking ${who} to pick another time.`;
  }
  const after = await readCall(database, call.dealId);
  const calendar = after?.record.eventId
    ? 'It is in your calendar.'
    : 'It is NOT in your calendar yet. Please add it yourself.';
  return `Kept: confirmed. ${who}, ${whenWords(call)}. ${calendar}`;
}

/** Three times for a text to a seller, or null when there are none. */
export async function offerCalls(dealId: string): Promise<CallOffer | null> {
  const now = new Date();
  const diary = await loadDiary(database, dealId, now);
  const times = timesToOffer(freeTimes(diary, now));
  return times.length > 0 ? { times, ...(await pageFor(dealId)) } : null;
}

export const holdCall = async (dealId: string, at: Date) => ({
  result: await bookCall(database, dealId, at),
  page: await pageFor(dealId),
});
