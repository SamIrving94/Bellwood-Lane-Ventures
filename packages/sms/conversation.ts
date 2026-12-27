import { callTimeWords } from '@repo/calendly/slots';
import type { PrismaClient } from '@repo/database/generated/client';
import { firstName, greetingName } from '@repo/database/person-name';
import {
  ADDRESS_NOT_GIVEN,
  moveNewCardToTalking,
} from '@repo/database/pipeline';
import {
  type AssistantOutput,
  type ConversationLine,
  runAssistant,
} from './assistant';
import { CALL_SETTINGS_KEY, parseCallSettings } from './calls';
import { phoneKey, ukMobileE164 } from './phone';
import {
  DEFAULT_SMS_SETTINGS,
  MAX_ASSISTANT_TURNS,
  NUDGE_AFTER_MS,
  NUDGE_UNTIL_MS,
  SMS_SETTINGS_KEY,
  type SmsFacts,
  type SmsSettings,
  abWinner,
  callChoice,
  checkAssistantReply,
  closingText,
  fillTemplate,
  firstTextFor,
  hasAddress,
  holidayFirstTemplate,
  holidayTextFor,
  inSendingHours,
  isAskingIfBot,
  isHolidayOn,
  isInheritedEnquiry,
  isQuietDay,
  isStopRequest,
  mergeFacts,
  nudgeFor,
  parseSmsSettings,
  pickVariant,
  pickedTime,
  timesList,
  variantStats,
} from './rules';
import {
  type SendResult,
  numbersThatTextedUs,
  sendViaTwilio,
  smsConfig,
} from './twilio';

/**
 * Seller texts, end to end: the first text, a seller's reply, the
 * assistant's answer, a founder typing from the card. Every text in or out
 * is stored (SmsMessage) and shows on the pipeline card.
 *
 * Rules that hold everywhere here:
 * - Nothing is ever sent to a number that said STOP (mode opted_out).
 * - The assistant only speaks while mode is "assistant". A founder texting
 *   from the card switches it to "person"; it stays quiet until resumed.
 * - A failed send is stored as failed, never retried blindly.
 * - Logs carry ids only, never a phone number or a message.
 */

type Db = PrismaClient;

/** Times a seller can pick for a call, when Settings has hours for them. */
export type CallOffer = {
  times: Date[];
  /** Their own page with every time on it. */
  link: string;
  /** Who rings, if Settings → Text number does not say. */
  caller: string;
};

type OfferCalls = (dealId: string) => Promise<CallOffer | null>;

/** Never throws: with no times to offer, the texts ask as they always did. */
async function timesFor(
  dealId: string | null,
  offerCalls: OfferCalls | undefined
): Promise<CallOffer | null> {
  if (!(dealId && offerCalls)) {
    return null;
  }
  const offer = await offerCalls(dealId).catch(() => null);
  return offer && offer.times.length > 0 ? offer : null;
}

const asOffered = (offer: CallOffer): string[] =>
  offer.times.map((t) => t.toISOString());

/**
 * `ignored`: a person said this number is not a seller (unknown-number.ts).
 * Hidden, not deleted, and back in view the moment it texts again.
 */
export type ThreadMode =
  | 'assistant'
  | 'person'
  | 'done'
  | 'opted_out'
  | 'ignored';

export async function getSmsSettings(db: Db): Promise<SmsSettings> {
  const row = await db.setting
    .findUnique({ where: { key: SMS_SETTINGS_KEY } })
    .catch(() => null);
  return row ? parseSmsSettings(row.value) : DEFAULT_SMS_SETTINGS;
}

/**
 * Who takes the call, by first name, from Settings → Text number ("Ant").
 * Null: the texts say "Someone from Kept".
 */
export async function getCallerName(db: Db): Promise<string | null> {
  const row = await db.setting
    .findUnique({ where: { key: CALL_SETTINGS_KEY } })
    .catch(() => null);
  const name = row ? parseCallSettings(row.value).forwardName : null;
  return firstName(name);
}

/** Whether this thread has ever sent a text from this founder message. */
async function hasSent(db: Db, threadId: string, template: string) {
  const row = await db.smsMessage.findFirst({
    where: { threadId, direction: 'outbound', template },
    select: { id: true },
  });
  return Boolean(row);
}

function statusCallbackUrl(): string | undefined {
  const base = process.env.SMS_PUBLIC_BASE_URL?.replace(/\/$/, '');
  return base ? `${base}/webhooks/sms/status` : undefined;
}

const OPEN = [
  'new_lead',
  'contacted',
  'valuation',
  'offer_made',
  'under_offer',
  'exchanged',
] as const;

const SAID_STOP: SendResult = {
  ok: false,
  error: 'This seller asked for no more texts.',
};

/** Store and send one text. Never throws for a provider failure. */
async function sendAndStore(
  db: Db,
  thread: { id: string; phone: string; dealId: string | null; mode: string },
  input: {
    body: string;
    author: 'system' | 'assistant' | 'person';
    userId?: string | null;
    template?: string | null;
  },
  send: (to: string, body: string) => Promise<SendResult> = defaultSend
): Promise<SendResult> {
  if (thread.mode === 'opted_out') {
    return SAID_STOP;
  }
  const result = await send(thread.phone, input.body);
  await db.smsMessage.create({
    data: {
      threadId: thread.id,
      dealId: thread.dealId,
      direction: 'outbound',
      author: input.author,
      userId: input.userId ?? null,
      body: input.body,
      template: input.template ?? null,
      providerId: result.ok ? result.providerId : null,
      status: result.ok ? result.status : 'failed',
      error: result.ok ? null : result.error.slice(0, 300),
    },
  });
  if (result.ok && thread.dealId) {
    // Counts as a try in the chase steps (apps/app/lib/pipeline-stages.ts).
    await db.dealActivity
      .create({
        data: {
          dealId: thread.dealId,
          action: 'contact',
          detail: 'Text sent',
          userId: input.userId ?? null,
        },
      })
      .catch(() => undefined);
  }
  return result;
}

async function defaultWhoTexted(since: Date): Promise<Set<string> | null> {
  const config = smsConfig();
  // Without Twilio nothing is sent, so only a test comes here without it.
  return config ? await numbersThatTextedUs(config, since) : new Set();
}

async function defaultSend(to: string, body: string): Promise<SendResult> {
  const config = smsConfig();
  if (!config) {
    return { ok: false, error: 'Texts are not set up yet (no Twilio keys).' };
  }
  return sendViaTwilio(config, {
    to,
    body,
    statusCallback: statusCallbackUrl(),
  });
}

/** What we already know from the enquiry form, as assistant facts. */
function factsFromEnquiry(q: {
  contactName: string | null;
  contactEmail: string | null;
  address: string | null;
  postcode: string | null;
  sellerSituation: string | null;
}): SmsFacts {
  const hasAddress =
    q.address && q.address !== ADDRESS_NOT_GIVEN && q.postcode?.trim();
  return {
    address: hasAddress ? q.address : null,
    postcode: hasAddress ? (q.postcode?.trim() ?? null) : null,
    reason: null,
    fullName: q.contactName?.trim().includes(' ') ? q.contactName.trim() : null,
    email: q.contactEmail ?? null,
    callTime: null,
  };
}

const FIRST_TEXT_WINDOW_MS = 24 * 3600_000;

/**
 * The first text, for every enquiry in the last 24 hours that has a UK
 * mobile, a pipeline card still at New, and no text conversation yet.
 * Run every minute by /cron/sms-first-text. Inside 8am to 9pm only, so an
 * evening enquiry gets its text at 8am. Claiming the phone number (the
 * unique thread row) before sending means two runs never text twice.
 */
export async function sendFirstTexts(
  db: Db,
  now: Date = new Date(),
  send?: (to: string, body: string) => Promise<SendResult>,
  offerCalls?: OfferCalls
): Promise<{
  checked: number;
  sent: number;
  failed: number;
  skipped?: string;
}> {
  const settings = await getSmsSettings(db);
  if (!settings.autoFirstText) {
    return { checked: 0, sent: 0, failed: 0, skipped: 'switched off' };
  }
  if (!(send || smsConfig())) {
    return { checked: 0, sent: 0, failed: 0, skipped: 'not set up' };
  }
  if (!inSendingHours(now)) {
    return { checked: 0, sent: 0, failed: 0, skipped: 'quiet hours' };
  }
  const quotes = await db.quoteRequest.findMany({
    where: {
      createdAt: { gte: new Date(now.getTime() - FIRST_TEXT_WINDOW_MS) },
      contactPhone: { not: null },
      dealLink: { isNot: null },
    },
    select: {
      id: true,
      contactName: true,
      contactPhone: true,
      contactEmail: true,
      address: true,
      postcode: true,
      sellerSituation: true,
      dealLink: {
        select: { dealId: true, deal: { select: { status: true } } },
      },
    },
    orderBy: { createdAt: 'asc' },
    take: 25,
  });
  const candidates = quotes
    .map((q) => ({ q, phone: ukMobileE164(q.contactPhone) }))
    .filter((c) => c.phone && c.q.dealLink?.deal.status === 'new_lead');
  if (candidates.length === 0) {
    return { checked: quotes.length, sent: 0, failed: 0 };
  }
  const taken = new Set(
    (
      await db.smsThread.findMany({
        where: { phone: { in: candidates.map((c) => c.phone as string) } },
        select: { phone: true },
      })
    ).map((t) => t.phone)
  );

  const caller = await getCallerName(db);
  const away = isHolidayOn(settings, now);
  let sent = 0;
  let failed = 0;
  for (const { q, phone } of candidates) {
    if (!phone || taken.has(phone)) {
      continue;
    }
    taken.add(phone);
    let thread: {
      id: string;
      phone: string;
      dealId: string | null;
      mode: string;
      variant: string | null;
    };
    const facts = factsFromEnquiry(q);
    // Only ask for what is missing: with the address already in, the first
    // text goes straight to the call-time choice and the assistant is done.
    const haveAddress = hasAddress(facts);
    const offer =
      haveAddress && !away
        ? await timesFor(q.dealLink?.dealId ?? null, offerCalls)
        : null;
    if (offer) {
      facts.offered = asOffered(offer);
    }
    try {
      thread = await db.smsThread.create({
        data: {
          phone,
          dealId: q.dealLink?.dealId ?? null,
          quoteRequestId: q.id,
          mode: haveAddress
            ? 'done'
            : settings.assistantOn
              ? 'assistant'
              : 'person',
          facts,
          // The A/B test is of the address question only.
          variant: haveAddress ? null : pickVariant(phone, settings),
        },
        select: {
          id: true,
          phone: true,
          dealId: true,
          mode: true,
          variant: true,
        },
      });
    } catch {
      continue; // another run claimed this number first
    }
    const r = await sendAndStore(
      db,
      thread,
      {
        body: firstTextFor(
          haveAddress
            ? away
              ? holidayFirstTemplate(settings)
              : offer
                ? settings.firstTextOfferTimes
                : settings.firstTextHaveAddress
            : thread.variant === 'B' && settings.firstTextB
              ? settings.firstTextB
              : settings.firstText,
          q.contactName,
          {
            caller: caller ?? offer?.caller,
            choice: callChoice(now),
            times: offer && timesList(offer.times),
            link: offer?.link,
            gentle: isInheritedEnquiry(q.sellerSituation)
              ? settings.inheritedLine
              : null,
          }
        ),
        author: 'system',
        // 'holiday' also keeps the next-day reminder away (sendNudges looks
        // for a firstText…): we asked nothing, so there is nothing to chase.
        template: haveAddress
          ? away
            ? 'holiday'
            : offer
              ? 'firstTextOfferTimes'
              : 'firstTextHaveAddress'
          : thread.variant === 'B'
            ? 'firstTextB'
            : 'firstText',
      },
      send
    );
    if (r.ok) {
      sent += 1;
    } else {
      failed += 1;
      console.warn('[sms] first text failed', {
        quoteRequestId: q.id,
        error: r.error,
      });
    }
  }
  return { checked: quotes.length, sent, failed };
}

/** The card a number belongs to: the thread's, else exactly ONE open card. */
async function cardForPhone(db: Db, phone: string): Promise<string | null> {
  const key = phoneKey(phone);
  if (!key) {
    return null;
  }
  const open = await db.deal.findMany({
    where: { status: { in: [...OPEN] }, sellerPhone: { not: null } },
    select: { id: true, sellerPhone: true },
    take: 500,
  });
  const hits = open.filter((d) => phoneKey(d.sellerPhone) === key);
  return hits.length === 1 ? hits[0].id : null;
}

export type InboundOutcome = {
  threadId: string;
  dealId: string | null;
  /** True when Twilio sent the same text twice: nothing new happened. */
  duplicate?: boolean;
  /** They picked a time we offered. The booked-calls job tells us about it. */
  held?: boolean;
  /** What the founders should hear about, if anything. */
  alert:
    | { kind: 'replied' }
    | { kind: 'handover'; reason: string }
    | { kind: 'ready_to_call' }
    | { kind: 'opted_out' }
    | null;
};

async function loadLines(
  db: Db,
  threadId: string
): Promise<ConversationLine[]> {
  const rows = await db.smsMessage.findMany({
    where: { threadId, status: { notIn: ['failed', 'blocked'] } },
    orderBy: { createdAt: 'asc' },
    select: { direction: true, body: true },
    take: 40,
  });
  return rows.map((r) => ({
    from: r.direction === 'inbound' ? 'seller' : 'kept',
    text: r.body,
  }));
}

/** Fill gaps on the card from what the seller texted. Never overwrites. */
export async function fillCard(
  db: Db,
  dealId: string,
  facts: SmsFacts
): Promise<void> {
  const deal = await db.deal.findUnique({
    where: { id: dealId },
    select: {
      address: true,
      postcode: true,
      sellerName: true,
      sellerEmail: true,
    },
  });
  if (!deal) {
    return;
  }
  const data: Record<string, string> = {};
  const noAddress = !deal.postcode.trim() || deal.address === ADDRESS_NOT_GIVEN;
  if (noAddress && facts.postcode && facts.address) {
    data.address = facts.address;
    data.postcode = facts.postcode;
  }
  if (!deal.sellerName && facts.fullName) {
    data.sellerName = facts.fullName;
  }
  if (!deal.sellerEmail && facts.email) {
    data.sellerEmail = facts.email;
  }
  if (Object.keys(data).length > 0) {
    await db.deal.update({ where: { id: dealId }, data });
  }
}

const factsLine = (f: SmsFacts) =>
  [
    f.address && `Address: ${f.address}`,
    f.reason && `Selling because: ${f.reason}`,
    f.fullName && `Name: ${f.fullName}`,
    f.callTime && `Call: ${f.callTime}`,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * A text from a seller. Stored first, whatever happens next. Then: STOP
 * ends the conversation for good; a New card moves to Talking; and while
 * the assistant is on, it answers, or steps back for a person.
 */
export async function handleInbound(
  db: Db,
  input: { from: string; body: string; providerId: string | null },
  deps: {
    send?: (to: string, body: string) => Promise<SendResult>;
    assistant?: typeof runAssistant;
    bookingLink?: (
      refId: string,
      name: string | null
    ) => Promise<{ url: string; hostName: string | null } | null>;
    offerCalls?: OfferCalls;
    bookCall?: (
      dealId: string,
      at: Date
    ) => Promise<{ result: 'ok' | 'taken' | 'closed'; page: CallPage }>;
    now?: Date;
  } = {}
): Promise<InboundOutcome> {
  const phone = ukMobileE164(input.from) ?? input.from.trim();
  const body = input.body.slice(0, 1600);
  let thread = await db.smsThread.findUnique({ where: { phone } });
  if (!thread) {
    const settings = await getSmsSettings(db);
    thread = await db.smsThread.create({
      data: {
        phone,
        dealId: await cardForPhone(db, phone),
        mode: settings.assistantOn ? 'assistant' : 'person',
        facts: {},
      },
    });
  } else if (!thread.dealId) {
    const dealId = await cardForPhone(db, phone);
    if (dealId) {
      thread = await db.smsThread.update({
        where: { id: thread.id },
        data: { dealId },
      });
    }
  }

  // Twilio retries a webhook it thinks failed: the same MessageSid twice is
  // one text. Any other failure is a text we did not keep, and must not pass
  // for a repeat: the caller emails it to the founders.
  try {
    await db.smsMessage.create({
      data: {
        threadId: thread.id,
        dealId: thread.dealId,
        direction: 'inbound',
        author: 'seller',
        body,
        providerId: input.providerId,
        status: 'received',
      },
    });
  } catch (err) {
    if ((err as { code?: string } | null)?.code !== 'P2002') {
      throw err;
    }
    return {
      threadId: thread.id,
      dealId: thread.dealId,
      duplicate: true,
      alert: null,
    };
  }
  let { mode } = thread;
  if (mode === 'ignored') {
    // Hidden, and texting again: a person should see it. STOP still stands.
    mode = thread.optedOutAt ? 'opted_out' : 'person';
  }
  thread = await db.smsThread.update({
    where: { id: thread.id },
    data: { lastInboundAt: deps.now ?? new Date(), mode },
  });
  if (thread.dealId) {
    await moveNewCardToTalking(db, thread.dealId, 'they texted us').catch(
      () => false
    );
  }

  const out = (alert: InboundOutcome['alert']): InboundOutcome => ({
    threadId: thread.id,
    dealId: thread.dealId,
    alert,
  });

  if (thread.mode === 'opted_out') {
    return out(null);
  }
  const settings = await getSmsSettings(db);
  if (isStopRequest(body)) {
    await db.smsThread.update({
      where: { id: thread.id },
      data: { mode: 'opted_out', optedOutAt: new Date() },
    });
    // One last text confirming it, sent before the switch would block it.
    await sendAndStore(
      db,
      { ...thread, mode: 'person' },
      {
        body: settings.stopConfirm,
        author: 'system',
        template: 'stopConfirm',
      },
      deps.send
    );
    return out({ kind: 'opted_out' });
  }
  const held = (thread.facts ?? {}) as SmsFacts;
  const caller = await getCallerName(db);

  // Honest if asked (founders, 20 Dec 2026): "is this a real person?" gets
  // a fixed answer from code, once, while texts are automatic.
  if (
    settings.assistantOn &&
    (thread.mode === 'assistant' || thread.mode === 'done') &&
    isAskingIfBot(body) &&
    !(await hasSent(db, thread.id, 'botAnswer'))
  ) {
    const answer = fillTemplate(settings.botAnswer, { caller });
    const ask =
      thread.mode === 'assistant' && !hasAddress(held)
        ? " If you're happy to, what's the full address of the home, with postcode?"
        : '';
    await sendAndStore(
      db,
      thread,
      { body: `${answer}${ask}`, author: 'system', template: 'botAnswer' },
      deps.send
    );
    return out({ kind: 'replied' });
  }

  if (thread.mode === 'done') {
    const offered = held.offered ?? [];
    const pick = pickedTime(body, offered.length);
    if (pick !== null && thread.dealId && deps.bookCall) {
      const at = new Date(offered[pick]);
      const { result, page } = await deps.bookCall(thread.dealId, at);
      // Picked once: a later "2" is about something else.
      await db.smsThread.update({
        where: { id: thread.id },
        data: { facts: { ...held, offered: [] } },
      });
      if (result !== 'closed') {
        const key = result === 'ok' ? 'held' : 'timeGone';
        await sendAndStore(
          db,
          thread,
          {
            body: aboutCall(settings, key, { at, page, caller }),
            author: 'system',
            template: key,
          },
          deps.send
        );
      }
      return result === 'ok'
        ? { ...out(null), held: true }
        : out({ kind: 'replied' });
    }
    // Their answer to the one call-time question. Kept as they wrote it,
    // for the card; nothing more is sent by itself.
    // The holiday text asks no question, so a "thanks" is not a call time.
    if (
      !held.callTime &&
      body.trim() &&
      !(await hasSent(db, thread.id, 'holiday'))
    ) {
      const facts = { ...held, callTime: body.trim().slice(0, 120) };
      await db.smsThread.update({
        where: { id: thread.id },
        data: { facts },
      });
      if (thread.dealId) {
        await db.dealActivity
          .create({
            data: {
              dealId: thread.dealId,
              action: 'sms_facts',
              detail: `By text, about a call: ${facts.callTime}`,
            },
          })
          .catch(() => undefined);
      }
    }
    return out({ kind: 'replied' });
  }
  if (thread.mode !== 'assistant') {
    return out({ kind: 'replied' });
  }

  if (!settings.assistantOn) {
    return out({ kind: 'replied' });
  }
  const stepBack = async (reason: string, text?: string) => {
    await db.smsThread.update({
      where: { id: thread.id },
      data: { mode: 'person', handoverReason: reason.slice(0, 200) },
    });
    if (text) {
      await sendAndStore(
        db,
        thread,
        { body: text, author: 'assistant' },
        deps.send
      );
    }
    return out({ kind: 'handover', reason });
  };
  if (thread.assistantTurns >= MAX_ASSISTANT_TURNS) {
    return stepBack('The assistant has asked enough. Over to you.');
  }

  const lines = await loadLines(db, thread.id);
  const inherited = thread.quoteRequestId
    ? isInheritedEnquiry(
        (
          await db.quoteRequest
            .findUnique({
              where: { id: thread.quoteRequestId },
              select: { sellerSituation: true },
            })
            .catch(() => null)
        )?.sellerSituation
      )
    : false;
  let result: AssistantOutput | null = null;
  try {
    result = await (deps.assistant ?? runAssistant)({
      held,
      conversation: lines,
      houseStyle: await winningOpening(db, settings),
      inherited,
    });
  } catch {
    result = null;
  }
  if (!result) {
    return stepBack('The assistant could not answer (model unavailable).');
  }

  const facts = mergeFacts(held, result.facts);
  await db.smsThread.update({
    where: { id: thread.id },
    data: { facts, assistantTurns: { increment: 1 } },
  });
  if (thread.dealId && factsLine(facts) !== factsLine(held)) {
    await fillCard(db, thread.dealId, facts).catch(() => undefined);
    await db.dealActivity
      .create({
        data: {
          dealId: thread.dealId,
          action: 'sms_facts',
          detail: `By text: ${factsLine(facts)}`,
        },
      })
      .catch(() => undefined);
  }

  if (result.handover) {
    const check = checkAssistantReply(result.reply);
    return stepBack(
      result.handoverReason ?? 'The assistant handed over.',
      check.ok ? result.reply : settings.handover
    );
  }

  if (hasAddress(facts)) {
    const first = greetingName(facts.fullName);
    // While we are away: no call time and no booking link, just the day we
    // are back.
    const away = isHolidayOn(settings, deps.now);
    const offer = away ? null : await timesFor(thread.dealId, deps.offerCalls);
    let link: { url: string; hostName: string | null } | null = null;
    try {
      link =
        deps.bookingLink && !away && !offer
          ? await deps.bookingLink(
              thread.quoteRequestId ?? thread.id,
              facts.fullName ?? null
            )
          : null;
    } catch {
      link = null;
    }
    await sendAndStore(
      db,
      thread,
      {
        body: away
          ? holidayTextFor(settings, first)
          : offer
            ? fillTemplate(settings.offerTimes, {
                name: first,
                caller: caller ?? offer.caller,
                times: timesList(offer.times),
                link: offer.link,
              })
            : closingText({
                firstName: first,
                bookingUrl: link?.url ?? null,
                hostName: link?.hostName ?? null,
                callTime: facts.callTime ?? null,
                caller,
                now: deps.now,
                settings,
              }),
        author: 'system',
        template: away
          ? 'holiday'
          : offer
            ? 'offerTimes'
            : link?.url
              ? 'closingWithLink'
              : 'closingNoLink',
      },
      deps.send
    );
    await db.smsThread.update({
      where: { id: thread.id },
      data: {
        mode: 'done',
        ...(offer && { facts: { ...facts, offered: asOffered(offer) } }),
      },
    });
    return out({ kind: 'ready_to_call' });
  }

  const check = checkAssistantReply(result.reply);
  if (!check.ok) {
    // The reply broke a rule: it is not sent. A person takes it from here.
    return stepBack(`The assistant's reply was held back: ${check.reason}.`);
  }
  await sendAndStore(
    db,
    thread,
    { body: result.reply.trim(), author: 'assistant' },
    deps.send
  );
  return out(null);
}

/**
 * One reminder, the next day, to a seller who never answered the first
 * text (founders, 20 Dec 2026: "one nudge, then stop"; after that the
 * chase tries are a person's). Only while their card is still New, the
 * texts are automatic, nobody has texted them from the card, and inside
 * 8am to 9pm on an ordinary day (isQuietDay). Claimed by a fixed id before
 * sending, so it goes once.
 *
 * "Never answered" is checked with Twilio too. A text that came in while our
 * database was down is not in our record, and it may have said STOP.
 */
export async function sendNudges(
  db: Db,
  now: Date = new Date(),
  send?: (to: string, body: string) => Promise<SendResult>,
  whoTexted: (since: Date) => Promise<Set<string> | null> = defaultWhoTexted
): Promise<{ sent: number; failed: number; skipped?: string }> {
  if (!(send || smsConfig())) {
    return { sent: 0, failed: 0, skipped: 'not set up' };
  }
  const sendOne = send ?? defaultSend;
  const settings = await getSmsSettings(db);
  if (!settings.autoFirstText) {
    return { sent: 0, failed: 0, skipped: 'switched off' };
  }
  if (!inSendingHours(now) || isQuietDay(now)) {
    return { sent: 0, failed: 0, skipped: 'quiet hours' };
  }
  const threads = await db.smsThread.findMany({
    where: {
      mode: { in: ['assistant', 'done'] },
      lastInboundAt: null,
      dealId: { not: null },
      createdAt: {
        gte: new Date(now.getTime() - NUDGE_UNTIL_MS),
        lte: new Date(now.getTime() - NUDGE_AFTER_MS),
      },
    },
    select: {
      id: true,
      phone: true,
      dealId: true,
      mode: true,
      quoteRequestId: true,
    },
    take: 25,
  });
  if (threads.length === 0) {
    return { sent: 0, failed: 0 };
  }
  const caller = await getCallerName(db);
  let sent = 0;
  let failed = 0;
  /** Asked once a run, and only when a reminder is about to go. */
  let texted: Promise<Set<string> | null> | undefined;
  for (const t of threads) {
    const deal = await db.deal.findUnique({
      where: { id: t.dealId as string },
      select: { status: true, sellerName: true },
    });
    if (deal?.status !== 'new_lead') {
      continue;
    }
    const msgs = await db.smsMessage.findMany({
      where: { threadId: t.id, direction: 'outbound' },
      select: { author: true, template: true },
    });
    // A person has texted, or it went already: leave it.
    if (msgs.some((m) => m.author === 'person' || m.template === 'nudge')) {
      continue;
    }
    if (!msgs.some((m) => m.template?.startsWith('firstText'))) {
      continue;
    }
    texted ??= whoTexted(new Date(now.getTime() - NUDGE_UNTIL_MS));
    const theyTexted = await texted;
    if (!theyTexted) {
      // Twilio cannot say. Nothing is claimed, so the next run asks again.
      return { sent, failed, skipped: 'Twilio did not answer' };
    }
    if (theyTexted.has(t.phone)) {
      await db.smsThread.update({
        where: { id: t.id },
        data: {
          mode: 'person',
          handoverReason:
            'They texted while the app was down. Look for it in your email.',
        },
      });
      continue;
    }
    const first = greetingName(deal.sellerName);
    const body = nudgeFor(settings, { name: first, caller }, now);
    let claim: { id: string };
    try {
      claim = await db.smsMessage.create({
        data: {
          threadId: t.id,
          dealId: t.dealId,
          direction: 'outbound',
          author: 'system',
          body,
          template: 'nudge',
          providerId: `nudge:${t.id}`,
          status: 'queued',
        },
        select: { id: true },
      });
    } catch {
      continue; // another run claimed it
    }
    const r = await sendOne(t.phone, body);
    await db.smsMessage.update({
      where: { id: claim.id },
      data: {
        providerId: r.ok ? r.providerId : `nudge:${t.id}`,
        status: r.ok ? r.status : 'failed',
        error: r.ok ? null : r.error.slice(0, 300),
      },
    });
    if (r.ok) {
      sent += 1;
      await db.dealActivity
        .create({
          data: {
            dealId: t.dealId as string,
            action: 'contact',
            detail: 'Text sent',
          },
        })
        .catch(() => undefined);
    } else {
      failed += 1;
      console.warn('[sms] nudge failed', { threadId: t.id, error: r.error });
    }
  }
  return { sent, failed };
}

/** The mobile on a card, for the first text to it. */
async function mobileOnCard(
  db: Db,
  dealId: string | undefined
): Promise<string | null> {
  if (!dealId) {
    return null;
  }
  const deal = await db.deal.findUnique({
    where: { id: dealId },
    select: { sellerPhone: true },
  });
  return ukMobileE164(deal?.sellerPhone);
}

/**
 * A founder's own text. Pauses the assistant. It goes to the mobile on the
 * card, or into the conversation given: they may have texted from a second
 * number, or from one that is on no card yet.
 */
export async function sendFromPerson(
  db: Db,
  input: { body: string; userId: string; dealId?: string; threadId?: string },
  send?: (to: string, body: string) => Promise<SendResult>
): Promise<SendResult> {
  const text = input.body.trim();
  if (!text) {
    return { ok: false, error: 'Write a message first.' };
  }
  if (text.length > 1000) {
    return { ok: false, error: 'Keep it under 1,000 letters.' };
  }
  const { threadId } = input;
  const phone = threadId ? null : await mobileOnCard(db, input.dealId);
  if (!(threadId || phone)) {
    return { ok: false, error: 'No UK mobile number on this card.' };
  }
  const existing = await db.smsThread.findUnique({
    where: threadId ? { id: threadId } : { phone: phone as string },
  });
  if (threadId && !existing) {
    return { ok: false, error: 'That conversation is gone.' };
  }
  // The date as well as the mode: hiding a number changes the mode, and STOP
  // is for good.
  if (existing?.mode === 'opted_out' || existing?.optedOutAt) {
    return SAID_STOP;
  }
  const thread = existing
    ? await db.smsThread.update({
        where: { id: existing.id },
        data: {
          dealId: existing.dealId ?? input.dealId ?? null,
          mode: existing.mode === 'done' ? 'done' : 'person',
          handoverReason:
            existing.mode === 'assistant'
              ? 'You took over.'
              : existing.handoverReason,
          // Their next "2" answers this text, not the times we offered.
          facts: { ...((existing.facts ?? {}) as SmsFacts), offered: [] },
        },
      })
    : await db.smsThread.create({
        data: {
          phone: phone as string,
          dealId: input.dealId ?? null,
          mode: 'person',
          facts: {},
        },
      });
  return sendAndStore(
    db,
    thread,
    {
      body: withStop(text, Boolean(existing)),
      author: 'person',
      userId: input.userId,
    },
    send
  );
}

/** A person's FIRST text to a seller also says how to stop. */
function withStop(text: string, hadConversation: boolean): string {
  return hadConversation ? text : `${text} Reply STOP to stop texts.`;
}

export type CallPage = { link: string; caller: string };

/** One of the texts about a call they picked. */
function aboutCall(
  settings: SmsSettings,
  key: 'held' | 'confirmed' | 'cantMake' | 'timeGone',
  call: { at: Date; page: CallPage; caller: string | null }
): string {
  return fillTemplate(settings[key], {
    caller: call.caller ?? call.page.caller,
    when: callTimeWords(call.at),
    link: call.page.link,
  });
}

/**
 * Tell a seller what one of us said to the time they picked. In the
 * conversation they have, or a new one with the mobile on their card. Null:
 * they have no mobile, so their page has to tell them.
 */
export async function textCallAnswer(
  db: Db,
  input: {
    dealId: string;
    key: 'confirmed' | 'cantMake';
    at: Date;
    page: CallPage;
  },
  send?: (to: string, body: string) => Promise<SendResult>
): Promise<SendResult | null> {
  const { dealId, key, at, page } = input;
  const existing = await db.smsThread.findFirst({
    where: { dealId },
    orderBy: { updatedAt: 'desc' },
  });
  const phone = existing ? null : await mobileOnCard(db, dealId);
  if (!(existing || phone)) {
    return null;
  }
  if (existing?.optedOutAt) {
    return SAID_STOP;
  }
  const thread =
    existing ??
    (await db.smsThread.upsert({
      where: { phone: phone as string },
      create: { phone: phone as string, dealId, mode: 'done', facts: {} },
      update: {},
    }));
  const [settings, caller] = await Promise.all([
    getSmsSettings(db),
    getCallerName(db),
  ]);
  return await sendAndStore(
    db,
    thread,
    {
      body: withStop(
        aboutCall(settings, key, { at, page, caller }),
        existing !== null
      ),
      author: 'system',
      template: key,
    },
    send
  );
}

/** Let the assistant carry on, or pause it. Never reopens a STOP. */
export async function setAssistantMode(
  db: Db,
  dealId: string,
  on: boolean
): Promise<void> {
  await db.smsThread.updateMany({
    where: { dealId, mode: { in: on ? ['person'] : ['assistant'] } },
    data: on
      ? { mode: 'assistant', handoverReason: null }
      : { mode: 'person', handoverReason: 'Paused by you.' },
  });
}

/** Delivery updates from Twilio. Unknown ids are ignored. */
export async function recordStatus(
  db: Db,
  input: { providerId: string; status: string; errorCode?: string | null }
): Promise<void> {
  await db.smsMessage.updateMany({
    where: { providerId: input.providerId, direction: 'outbound' },
    data: {
      status: input.status.slice(0, 30),
      error: input.errorCode ? `Twilio error ${input.errorCode}` : undefined,
    },
  });
}

/**
 * The A/B test's winning first text, once there is a clear one (abWinner),
 * shown to the assistant as the tone sellers answer best. Founder-written
 * words that passed the rules, so they are safe to imitate. Null otherwise.
 */
export async function winningOpening(
  db: Db,
  settings: SmsSettings
): Promise<string | null> {
  if (!settings.firstTextB) {
    return null;
  }
  try {
    const stats = await loadVariantStats(db);
    const w = abWinner(stats);
    if (!w) {
      return null;
    }
    return w === 'B' ? settings.firstTextB : settings.firstText;
  } catch {
    return null;
  }
}

/** Results per first-text version, from every conversation that got one. */
export async function loadVariantStats(db: Db) {
  const threads = await db.smsThread.findMany({
    where: { variant: { not: null } },
    select: { id: true, variant: true, mode: true, lastInboundAt: true },
    take: 5000,
  });
  return variantStats(
    threads.map((t) => ({
      variant: t.variant,
      mode: t.mode,
      replied: t.lastInboundAt !== null,
    }))
  );
}
