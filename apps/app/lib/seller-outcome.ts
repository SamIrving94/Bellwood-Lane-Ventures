import { isBookedCall } from '@repo/database/booked-call';
import type {
  DealStatus,
  Prisma,
  PrismaClient,
} from '@repo/database/generated/client';
import { firstName } from '@repo/database/person-name';
import { z } from 'zod';
import { type BackOn, askAgainOn, workdayFrom, workdaysOn } from './days-off';
import { pounds } from './money';
import { isOfferSent } from './offer-label';
import {
  LOST_REASONS,
  NOT_NOW,
  OFFER_SENT,
  OWN_STEPS,
  STAGE_ASKS,
  chaseTries,
  isAnyTime,
  nextChaseStep,
  stepWhen,
} from './pipeline-stages';
import { openSellerTodos } from './seller-todos';
import { longAgo, ukDay, ukDayTitle } from './uk-time';
import { viewedAt } from './viewing-step';

/**
 * What one tap does to a seller's card.
 *
 * The rule: whatever happened, the card ends up with a date on it, or
 * closed. Until 24 Dec 2026 "Spoke to them" left "No next step", so the
 * person who had just rung everyone still had everyone on their list.
 *
 * `decide` is the rule and is pure (__tests__/seller-outcome.test.ts).
 * `applyOutcome` writes it in one go and hands back what `undoOutcome`
 * needs. Nothing here contacts a seller.
 */

const at = z.string().datetime().nullable();
const note = z.string().trim().max(500).nullish();
/** What we offered. Left out, the figure on the card stays as it is. */
const pence = z.number().int().positive().max(10_000_000_000).nullish();

export const outcomeSchema = z.discriminatedUnion('kind', [
  /** Rang, nobody picked up. */
  z.object({ kind: z.literal('no_answer') }),
  /** Rang and spoke. No date keeps a later one, or books a follow-up. */
  z.object({ kind: z.literal('spoke'), at, note }),
  /** We see the tap that opens WhatsApp or the mail app, not the message. */
  z.object({ kind: z.literal('whatsapp') }),
  z.object({ kind: z.literal('email_opened') }),
  /** Sent from the app. The text logs itself (sendAndStore in @repo/sms). */
  z.object({ kind: z.literal('texted') }),
  z.object({ kind: z.literal('emailed') }),
  /** Their message needs no answer. */
  z.object({ kind: z.literal('seen'), at, note }),
  /** A date and nothing else: no call was made. */
  z.object({
    kind: z.literal('book'),
    at: z.string().datetime(),
    note,
    pence,
    /** It goes with moving the card to another stage. */
    moved: z.boolean().default(false),
  }),
  /** Our written offer went to them. The date is when we ask about it. */
  z.object({
    kind: z.literal('offer_sent'),
    at,
    note,
    pence,
    called: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal('not_now'),
    months: z.union([z.literal(1), z.literal(3), z.literal(6)]),
    called: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal('close'),
    reason: z.enum(LOST_REASONS),
    called: z.boolean().default(false),
  }),
]);

export type Outcome = z.infer<typeof outcomeSchema>;
/** What a button sends: `called` may be left out. */
export type OutcomeInput = z.input<typeof outcomeSchema>;

type Activity = { action: string; detail: string | null; createdAt: Date };

export type SellerState = {
  status: DealStatus;
  stageEnteredAt: Date;
  nextStepAt: Date | null;
  nextStepNote: string | null;
  lostReason: string | null;
  /** Contact log lines since the card entered its stage. */
  activities: Activity[];
};

export type Change = {
  status: DealStatus | null;
  /** Null leaves the plan alone. */
  plan: {
    nextStepAt: Date | null;
    nextStepNote: string | null;
    lostReason: string | null;
  } | null;
  logs: { action: string; detail: string }[];
};

const SPOKE = { action: 'contact', detail: 'Called, spoke to them' };

const CONTACT_LOG: Partial<Record<Outcome['kind'], string>> = {
  no_answer: 'Called, no answer',
  whatsapp: 'Opened WhatsApp',
  email_opened: 'Opened email',
  emailed: 'Email sent',
};

/** A chase step the app booked. Anything else is a person's own date. */
const isChase = (stepNote: string | null | undefined): boolean =>
  stepNote === OWN_STEPS.secondTry || stepNote === OWN_STEPS.thirdTry;

/** "Moved from offer made to under offer". Counts and the thread read it. */
export const moveLog = (from: DealStatus, to: DealStatus): string =>
  `Moved from ${from.replace('_', ' ')} to ${to.replace('_', ' ')}`;

/**
 * The log line for a date picked while moving a card. Its own name, because
 * a date like that is not an answer to somebody who wrote (needs-you).
 */
export const MOVE_DATE = 'stage_date';

const HOUR = 60 * 60 * 1000;
const TWO_WORKDAYS = 2;
const WEEK = 7;
const TEN = 10;

/**
 * Whether a card has no date worth keeping: none, one that has passed, or a
 * step of the app's own for somebody a person has just moved on by hand.
 */
export const nothingBooked = (
  plan: { nextStepAt: Date | null; nextStepNote: string | null } | null,
  now: Date = new Date()
): boolean =>
  !plan?.nextStepAt ||
  plan.nextStepAt <= now ||
  isChase(plan.nextStepNote) ||
  plan.nextStepNote === OWN_STEPS.sendOffer;

/** "Next step 5 Jan 2027, 10:00: Call". */
export function stepLog(date: Date | null, stepNote: string | null): string {
  if (!date) {
    return 'Next step cleared';
  }
  const when = date.toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/London',
  });
  return `Next step ${when}${stepNote ? `: ${stepNote}` : ''}`;
}

const isClosedState = (s: SellerState) =>
  s.status === 'completed' ||
  s.status === 'rejected' ||
  s.status === 'withdrawn';

const isParked = (s: SellerState) =>
  s.status === 'withdrawn' && s.lostReason === NOT_NOW;

export function decide(
  state: SellerState,
  outcome: Outcome,
  now: Date = new Date(),
  /** While we are away: no step the app picks comes before this day. */
  backOn: BackOn = null
): Change {
  const logs: Change['logs'] = [];
  const contact = CONTACT_LOG[outcome.kind];
  if (contact) {
    logs.push({ action: 'contact', detail: contact });
  }
  const parked = isParked(state);
  const closed = isClosedState(state) && !parked;
  const booked = state.nextStepAt;
  const keep: Change = { status: null, plan: null, logs };

  if (outcome.kind === 'close' || outcome.kind === 'not_now') {
    if (state.status === 'completed') {
      throw new Error('This sale is completed.');
    }
    if (outcome.called) {
      logs.push(SPOKE);
    }
  }

  if (outcome.kind === 'close') {
    const noReply = outcome.reason === 'No reply';
    logs.push(
      noReply
        ? { action: 'lost_reason', detail: 'Lost: No reply' }
        : {
            action: 'removed',
            detail: `Removed from the pipeline: ${outcome.reason}`,
          }
    );
    return {
      status: noReply ? 'rejected' : 'withdrawn',
      plan: {
        nextStepAt: null,
        nextStepNote: null,
        lostReason: outcome.reason,
      },
      logs,
    };
  }

  if (outcome.kind === 'not_now') {
    const back = askAgainOn(now, outcome.months);
    logs.push({
      action: 'not_now',
      detail: `Not now. Check in ${back.toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Europe/London' })}`,
    });
    return {
      status: 'withdrawn',
      plan: {
        nextStepAt: back,
        nextStepNote: OWN_STEPS.stillSelling,
        lostReason: NOT_NOW,
      },
      logs,
    };
  }

  // A finished sale has no next step. The call or message is still logged.
  if (state.status === 'completed') {
    if (outcome.kind === 'spoke') {
      logs.push(SPOKE);
    } else if (outcome.kind === 'seen') {
      logs.push({ action: 'seen', detail: 'No reply needed' });
    }
    return keep;
  }

  const step = (
    nextStepAt: Date,
    nextStepNote: string,
    status: DealStatus | null = null
  ): Change => ({
    status,
    plan: {
      nextStepAt,
      nextStepNote,
      // On the board again, so "Not now" or "Lost" comes off the card.
      lostReason: status === null ? state.lostReason : null,
    },
    logs,
  });
  const chosen = (value: string | null): Date | null => {
    const date = value ? new Date(value) : null;
    // The day an offer was promised for stays that day, even once it is over.
    const promised = 'note' in outcome && outcome.note === OWN_STEPS.sendOffer;
    if (date && !promised && date.getTime() < now.getTime() - HOUR) {
      throw new Error('Pick a time that has not passed yet.');
    }
    return date;
  };

  /** A real conversation puts a card at Talking, wherever it had got to. */
  const talking = (): DealStatus | null => {
    if (state.status === 'new_lead') {
      logs.push({
        action: 'status_change',
        detail: 'Moved from New to Talking (call answered)',
      });
      return 'contacted';
    }
    if (closed || parked) {
      logs.push({
        action: 'brought_back',
        detail: 'Back on the board (Talking)',
      });
      return 'contacted';
    }
    return null;
  };
  const book = (date: Date, text: string, status: DealStatus | null) => {
    const moved = outcome.kind === 'book' && outcome.moved;
    logs.push({
      action: moved ? MOVE_DATE : 'next_step',
      detail: stepLog(date, text),
    });
    return step(date, text, status);
  };

  if (outcome.kind === 'offer_sent') {
    if (outcome.called) {
      logs.push(SPOKE);
    }
    logs.push({
      action: 'contact',
      detail: outcome.pence
        ? `${OFFER_SENT}: ${pounds(outcome.pence)}`
        : OFFER_SENT,
    });
    const status = isOfferSent(state.status) ? null : 'offer_made';
    if (status) {
      logs.push({
        action: 'status_change',
        detail: moveLog(state.status, status),
      });
    }
    const date = chosen(outcome.at);
    if (date) {
      const ask = outcome.note || STAGE_ASKS.offer_made?.note;
      return book(date, ask ?? 'Call', status);
    }
    // A later date that a person agreed stands. One of our own is for before
    // the offer went.
    const agreed = booked && booked > now && !isAnyTime(state.nextStepNote);
    return agreed && !(closed || parked)
      ? step(booked, state.nextStepNote || 'Call', status)
      : book(
          workdaysOn(now, TWO_WORKDAYS, TEN, backOn),
          OWN_STEPS.askOffer,
          status
        );
  }

  if (outcome.kind === 'spoke' || outcome.kind === 'book') {
    if (outcome.kind === 'spoke') {
      logs.push(SPOKE);
    }
    const date = chosen(outcome.at);
    const status = outcome.kind === 'spoke' || closed ? talking() : null;
    if (date) {
      return book(date, outcome.note || 'Call', status);
    }
    // A later day stands, and so does the day we promised an offer for.
    const promised = state.nextStepNote === OWN_STEPS.sendOffer;
    if (booked && !closed && (promised || ukDay(booked) > ukDay(now))) {
      return step(booked, state.nextStepNote || 'Call', status);
    }
    const followUp = workdaysOn(now, TWO_WORKDAYS, TEN, backOn);
    return book(followUp, OWN_STEPS.followUp, status);
  }

  // How the viewing went, and an offer we owe, are answered by nothing else:
  // a call they did not pick up must not make us forget the promise.
  const owed =
    !(closed || parked) &&
    (viewedAt(state, now) !== null ||
      state.nextStepNote === OWN_STEPS.sendOffer);

  if (outcome.kind === 'seen') {
    logs.push({ action: 'seen', detail: 'No reply needed' });
    const date = chosen(outcome.at);
    if (date) {
      return book(date, outcome.note || 'Call', null);
    }
    // Closed sellers stay closed, and a date still to come still stands.
    if (closed || owed || (booked && booked > now)) {
      return keep;
    }
    return book(workdayFrom(now, WEEK, TEN, backOn), OWN_STEPS.checkOn, null);
  }

  // A try: a call with no answer, or a message from us.
  if (owed) {
    return keep;
  }
  if (state.status === 'new_lead') {
    const tries = chaseTries(
      [...state.activities, ...logs.map((l) => ({ ...l, createdAt: now }))],
      state.stageEnteredAt
    );
    const next = nextChaseStep(tries, now, backOn);
    const agreed = booked && booked > next.at && !isChase(state.nextStepNote);
    return agreed ? keep : step(next.at, next.note);
  }
  if (outcome.kind === 'no_answer') {
    const again = workdayFrom(now, 1, TEN, backOn);
    if (closed) {
      return step(again, OWN_STEPS.again, talking());
    }
    // Ringing early for a call later today does not cancel that call. A step
    // that would do at any time today is done.
    if (
      booked &&
      booked.getTime() > now.getTime() + HOUR &&
      !(isAnyTime(state.nextStepNote) && ukDay(booked) === ukDay(now))
    ) {
      return keep;
    }
    return step(again, OWN_STEPS.again);
  }
  if (closed || (booked && booked > now)) {
    return keep;
  }
  return step(workdaysOn(now, TWO_WORKDAYS, TEN, backOn), OWN_STEPS.replied);
}

const STATUSES = [
  'new_lead',
  'contacted',
  'valuation',
  'offer_made',
  'under_offer',
  'exchanged',
  'completed',
  'rejected',
  'withdrawn',
] as const satisfies readonly DealStatus[];

const dateOrNull = z.coerce.date().nullable();

/** What Undo sends back. Checked against the card before it is used. */
export const undoSchema = z.object({
  dealId: z.string().min(1).max(60),
  before: z.object({
    status: z.enum(STATUSES),
    stageEnteredAt: z.coerce.date(),
    nextStepAt: dateOrNull,
    nextStepNote: z.string().max(2000).nullable(),
    lostReason: z.string().max(100).nullable(),
    /** Only when the tap put another figure on the card. */
    offerPence: z.number().int().nullable().optional(),
    /** Only when the tap took a call they had booked off the card. */
    callAt: z.coerce.date().optional(),
  }),
  after: z.object({ status: z.enum(STATUSES), nextStepAt: dateOrNull }),
  logIds: z.array(z.string().max(60)).max(10),
  todoIds: z.array(z.string().max(60)).max(50),
});

export type UndoToken = z.infer<typeof undoSchema>;

export type Applied = {
  /** What happens next, in one plain line. */
  said: string;
  /** Null when there is nothing to take back: it was saved the first time. */
  undo: UndoToken | null;
};

/** "tomorrow", but "on Tue 29 Dec", for a step with no clock. */
const onDay = (at: Date, stepNote: string | null, now: Date): string => {
  const when = stepWhen(at, stepNote, now);
  return when === 'today' || when === 'tomorrow' ? when : `on ${when}`;
};

/** One line for the notice: whose tap that was, and when they come back. */
export function sayWhatNext(
  outcome: Outcome,
  after: {
    status: DealStatus;
    nextStepAt: Date | null;
    nextStepNote: string | null;
  },
  sellerName: string | null,
  tries: number,
  now: Date
): string {
  const first = firstName(sellerName);
  const who = first ?? 'This seller';
  const them = first ?? 'them';
  const next = after.nextStepAt;
  if (outcome.kind === 'close') {
    return `${who} is closed.`;
  }
  if (outcome.kind === 'not_now' && next) {
    return `We ask ${them} again on ${ukDayTitle(next, now)}.`;
  }
  if (!next || after.status === 'completed') {
    return `Saved for ${them}.`;
  }
  if (viewedAt(after, now)) {
    return `Saved for ${them}. How the viewing went is still to say.`;
  }
  if (after.status === 'new_lead' && next <= now) {
    return `That was try ${tries}. Close ${them}, or try once more.`;
  }
  if (after.nextStepNote === OWN_STEPS.sendOffer) {
    const day = stepWhen(next, after.nextStepNote, now);
    const by = ukDay(next) > ukDay(now) ? `by ${day}` : 'today';
    return `Send ${them} the offer ${by}.`;
  }
  const anyTime = isAnyTime(after.nextStepNote);
  const when = anyTime
    ? onDay(next, after.nextStepNote, now)
    : stepWhen(next, after.nextStepNote, now);
  const booked = `${who} is booked for ${when}.`;
  switch (outcome.kind) {
    case 'offer_sent':
      return `${OFFER_SENT}. We ask ${them} about it ${when}.`;
    case 'no_answer':
      return anyTime ? `We try ${them} again ${when}.` : booked;
    case 'whatsapp':
    case 'email_opened':
    case 'texted':
    case 'emailed':
      return anyTime ? `No reply? ${who} comes back ${when}.` : booked;
    case 'seen':
      return anyTime
        ? `${who} is off your list. We check in ${when}.`
        : `${who} is off your list until ${when}.`;
    default:
      return anyTime ? `${who} comes back ${when}.` : booked;
  }
}

const THEM = 'them';
const whose = (who: string) => (who === THEM ? 'their' : `${who}'s`);

/**
 * What the other one of us did, in one plain line. One tap can log a few
 * things at once: the first in this list is the one worth saying.
 */
const DID: Record<string, (who: string, detail: string) => string> = {
  not_now: (who) => `put ${who} on "Not now"`,
  lost_reason: (who) => `closed ${who}`,
  removed: (who) => `closed ${who}`,
  contact: (who, d) => {
    if (d.startsWith('Called')) {
      return d.includes('spoke') ? `spoke to ${who}` : `rang ${who}`;
    }
    if (d.startsWith(OFFER_SENT)) {
      return `sent ${who} our offer`;
    }
    // We see WhatsApp being opened, not whether anything was sent.
    return d.startsWith('Opened')
      ? `was writing to ${who}`
      : `sent ${who} a message`;
  },
  seen: (who) => `dealt with ${who}`,
  next_step: (who, d) =>
    d.startsWith('Next step cleared')
      ? `cleared the date for ${who}`
      : `booked ${who}`,
  [MOVE_DATE]: (who) => `booked ${who}`,
  status_change: (who) => `moved ${whose(who)} card`,
};
const WORTH = Object.keys(DID);

export type OtherTap = {
  id: string;
  action: string;
  detail: string | null;
  createdAt: Date;
  userId: string | null;
};

/** "Sam spoke to Fiona 2 min ago." Without a name to use, "them". */
export function sayWhoElse(
  row: Pick<OtherTap, 'action' | 'detail' | 'createdAt'>,
  by: string | null,
  now: Date,
  who: string = THEM
): string | null {
  const did = DID[row.action]?.(who, row.detail ?? '');
  return did
    ? `${by ?? 'Somebody else here'} ${did} ${longAgo(row.createdAt, now)}.`
    : null;
}

/** The lines of one tap are written a thousandth of a second apart. */
const ONE_TAP_MS = 1000;
const A_FEW = 6;

/** The last thing anybody but this person did to a seller, since then. */
export async function lastByOther(
  db: PrismaClient,
  { dealId, userId, since }: { dealId: string; userId: string; since: Date }
): Promise<OtherTap | null> {
  const rows = await db.dealActivity.findMany({
    where: {
      dealId,
      userId: { notIn: [userId] },
      action: { in: WORTH },
      createdAt: { gte: since },
    },
    orderBy: { createdAt: 'desc' },
    take: A_FEW,
    select: {
      id: true,
      action: true,
      detail: true,
      createdAt: true,
      userId: true,
    },
  });
  const [last] = rows;
  const sameTap = rows.filter(
    (r) =>
      r.userId === last.userId &&
      last.createdAt.getTime() - r.createdAt.getTime() < ONE_TAP_MS
  );
  return (
    sameTap.sort(
      (a, b) => WORTH.indexOf(a.action) - WORTH.indexOf(b.action)
    )[0] ?? null
  );
}

/** Two people, one list: longer ago than this and it was on screen. */
const JUST_NOW = HOUR;

type Db = PrismaClient;

const PLAN = {
  select: {
    nextStepAt: true,
    nextStepNote: true,
    lostReason: true,
    updatedAt: true,
    updatedBy: true,
  },
} satisfies Prisma.Deal$planArgs;

/**
 * The call they had booked, when this step takes its place: it is off. Left
 * on the card it would hold a time nobody needs, stay in the calendar, and
 * buzz our phones. Null when there is none, or it still stands.
 */
export function callReplaced(
  callAt: Date | null,
  before: { nextStepAt: Date | null; nextStepNote: string | null },
  plan: { nextStepAt: Date | null } | null,
  now: Date
): Date | null {
  const wasNext =
    callAt !== null &&
    callAt > now &&
    isBookedCall(before.nextStepNote) &&
    sameTime(before.nextStepAt, callAt);
  return wasNext && plan && !sameTime(plan.nextStepAt, callAt) ? callAt : null;
}

/** The log line a tap writes first, so a second go finds the first one. */
const tapId = (key: string) => `tap_${key}`;

/** The first go is being saved this very moment. */
const isTaken = (err: unknown): boolean =>
  (err as { code?: unknown } | null)?.code === 'P2002';

const SAVED_BEFORE: Applied = { said: 'Saved.', undo: null };

/** What happened stays true, whoever has seen to the card since. */
const HAPPENED = new Set(['contact', 'seen']);

export async function applyOutcome(
  db: Db,
  input: {
    dealId: string;
    outcome: Outcome;
    userId: string;
    /** When it was tapped: before now, if it waited for a signal. */
    now?: Date;
    /** Made on the phone. The same tap sent twice is saved once. */
    key?: string;
    /** It was sent before, and the answer never came. */
    again?: boolean;
    backOn?: BackOn;
    nameOf?: (userId: string) => Promise<string | null>;
  }
): Promise<Applied> {
  const { dealId, outcome, userId, key, backOn = null } = input;
  const now = input.now ?? new Date();
  if (key && input.again) {
    const first = await db.dealActivity.findUnique({
      where: { id: tapId(key) },
      select: { id: true },
    });
    if (first) {
      return SAVED_BEFORE;
    }
  }
  const deal = await db.deal.findUnique({
    where: { id: dealId },
    select: {
      status: true,
      stageEnteredAt: true,
      sellerName: true,
      ourOfferPence: true,
      calendlyEventAt: true,
      plan: PLAN,
    },
  });
  if (!deal) {
    throw new Error('That seller is no longer in the app.');
  }
  const [activities, todoIds, other] = await Promise.all([
    db.dealActivity.findMany({
      where: {
        dealId,
        action: 'contact',
        createdAt: { gte: deal.stageEnteredAt },
      },
      select: { action: true, detail: true, createdAt: true },
    }),
    openSellerTodos(db, dealId),
    lastByOther(db, {
      dealId,
      userId,
      since: new Date(now.getTime() - JUST_NOW),
    }),
  ]);
  const before = {
    status: deal.status,
    stageEnteredAt: deal.stageEnteredAt,
    nextStepAt: deal.plan?.nextStepAt ?? null,
    nextStepNote: deal.plan?.nextStepNote ?? null,
    lostReason: deal.plan?.lostReason ?? null,
  };
  const wanted = decide({ ...before, activities }, outcome, now, backOn);
  const offerPence = 'pence' in outcome && outcome.pence ? outcome.pence : null;
  // It waited on a phone, and meanwhile somebody else has seen to them. An
  // old tap never wipes a newer date, no more than an old Undo does.
  const overtaken =
    deal.plan !== null &&
    deal.plan.updatedAt > now &&
    deal.plan.updatedBy !== userId;
  const change: Change = overtaken
    ? {
        status: null,
        plan: null,
        logs: wanted.logs.filter((l) => HAPPENED.has(l.action)),
      }
    : wanted;

  const callAt = callReplaced(deal.calendlyEventAt, before, change.plan, now);

  const logs = change.logs.map((l, i) =>
    db.dealActivity.create({
      data: {
        ...(key && i === 0 ? { id: tapId(key) } : {}),
        dealId,
        ...l,
        userId,
        // One after the other, so the timeline reads in the right order.
        createdAt: new Date(now.getTime() + i),
      },
      select: { id: true },
    })
  );
  const writes: Prisma.PrismaPromise<unknown>[] = [];
  if (change.status || callAt || (offerPence && !overtaken)) {
    writes.push(
      db.deal.update({
        where: { id: dealId },
        data: {
          ...(change.status && { status: change.status, stageEnteredAt: now }),
          ...(offerPence && !overtaken && { ourOfferPence: offerPence }),
          ...(callAt && { calendlyEventAt: null }),
        },
      })
    );
  }
  if (change.plan) {
    writes.push(
      db.dealPlan.upsert({
        where: { dealId },
        create: { dealId, ...change.plan, updatedBy: userId },
        update: { ...change.plan, updatedBy: userId },
      })
    );
  }
  if (todoIds.length > 0 && !overtaken) {
    writes.push(
      db.founderAction.updateMany({
        where: { id: { in: todoIds } },
        data: { status: 'completed', resolvedBy: userId, resolvedAt: now },
      })
    );
  }
  // All or nothing: half a tap would leave a card moved with no date on it.
  let results: unknown[];
  try {
    results = await db.$transaction<Prisma.PrismaPromise<unknown>[]>([
      ...logs,
      ...writes,
    ]);
  } catch (err) {
    if (key && isTaken(err)) {
      return SAVED_BEFORE;
    }
    throw err;
  }

  const plan = change.plan ?? before;
  const after = {
    status: change.status ?? before.status,
    nextStepAt: plan.nextStepAt,
  };
  const tries = chaseTries(
    [...activities, ...change.logs.map((l) => ({ ...l, createdAt: now }))],
    deal.stageEnteredAt
  );
  const said = sayWhatNext(
    outcome,
    { ...after, nextStepNote: plan.nextStepNote },
    deal.sellerName,
    tries,
    now
  );
  const whoElse =
    other?.userId &&
    sayWhoElse(other, (await input.nameOf?.(other.userId)) ?? null, now);
  if (overtaken) {
    const who = firstName(deal.sellerName) ?? 'This seller';
    return {
      said: `${who}: ${whoElse || 'their card has changed since.'} That stands.`,
      undo: null,
    };
  }
  return {
    said: whoElse ? `${said} ${whoElse}` : said,
    undo: {
      dealId,
      before: {
        ...before,
        ...(offerPence && { offerPence: deal.ourOfferPence }),
        ...(callAt && { callAt }),
      },
      after,
      logIds: results
        .slice(0, logs.length)
        .map((r) => (r as { id: string }).id),
      todoIds,
    },
  };
}

/**
 * A log line somebody took back. The row is kept, not deleted; the new name
 * takes it out of every count and off the timeline.
 */
export const UNDONE_ACTION = 'undone';

const sameTime = (a: Date | null, b: Date | null) =>
  (a?.getTime() ?? null) === (b?.getTime() ?? null);

/**
 * Put the card back as it was. Refused when someone has changed it since,
 * so an old Undo can never wipe a newer date.
 */
export async function undoOutcome(
  db: Db,
  token: UndoToken,
  userId: string
): Promise<void> {
  const { dealId, before, after } = token;
  const deal = await db.deal.findUnique({
    where: { id: dealId },
    select: { status: true, plan: PLAN },
  });
  if (
    !deal ||
    deal.status !== after.status ||
    !sameTime(deal.plan?.nextStepAt ?? null, after.nextStepAt)
  ) {
    throw new Error('This card has changed since, so it was left alone.');
  }
  const plan = {
    nextStepAt: before.nextStepAt,
    nextStepNote: before.nextStepNote,
    lostReason: before.lostReason,
    updatedBy: userId,
  };
  await db.$transaction([
    db.deal.update({
      where: { id: dealId },
      data: {
        status: before.status,
        stageEnteredAt: before.stageEnteredAt,
        ...(before.offerPence !== undefined && {
          ourOfferPence: before.offerPence,
        }),
        ...(before.callAt && { calendlyEventAt: before.callAt }),
      },
    }),
    db.dealPlan.upsert({
      where: { dealId },
      create: { dealId, ...plan },
      update: plan,
    }),
    db.dealActivity.updateMany({
      where: { id: { in: token.logIds }, dealId },
      data: { action: UNDONE_ACTION },
    }),
    db.founderAction.updateMany({
      where: { id: { in: token.todoIds }, resolvedBy: userId },
      data: { status: 'pending', resolvedBy: null, resolvedAt: null },
    }),
  ]);
}
