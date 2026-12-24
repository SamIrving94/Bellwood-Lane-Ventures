import type {
  DealStatus,
  Prisma,
  PrismaClient,
} from '@repo/database/generated/client';
import { z } from 'zod';
import {
  LOST_REASONS,
  NOT_NOW,
  chaseTries,
  nextChaseStep,
} from './pipeline-stages';
import { openSellerTodos } from './seller-todos';
import {
  ukAt,
  ukDay,
  ukDayTitle,
  ukFuture,
  ukMonthsAt,
  ukWorkingAt,
} from './uk-time';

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
  z.object({ kind: z.literal('book'), at: z.string().datetime(), note }),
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
const CHASE_NOTE = /^(2nd|3rd) try$/;

const HOUR = 60 * 60 * 1000;

/**
 * Whether a card has no date worth keeping: none, one that has passed, or a
 * chase step for somebody a person has just moved on by hand.
 */
export const nothingBooked = (
  plan: { nextStepAt: Date | null; nextStepNote: string | null } | null,
  now: Date = new Date()
): boolean =>
  !plan?.nextStepAt ||
  plan.nextStepAt <= now ||
  CHASE_NOTE.test(plan.nextStepNote ?? '');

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
  now: Date = new Date()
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
    const back = ukMonthsAt(now, outcome.months, 10);
    logs.push({
      action: 'not_now',
      detail: `Not now. Check in ${back.toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Europe/London' })}`,
    });
    return {
      status: 'withdrawn',
      plan: {
        nextStepAt: back,
        nextStepNote: 'Check in: still thinking of selling?',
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
      // Talking to them again takes "Not now" or "Lost" off the card.
      lostReason: status === 'contacted' ? null : state.lostReason,
    },
    logs,
  });
  const chosen = (value: string | null): Date | null => {
    const date = value ? new Date(value) : null;
    if (date && date.getTime() < now.getTime() - HOUR) {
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
    logs.push({ action: 'next_step', detail: stepLog(date, text) });
    return step(date, text, status);
  };

  if (outcome.kind === 'spoke' || outcome.kind === 'book') {
    if (outcome.kind === 'spoke') {
      logs.push(SPOKE);
    }
    const date = chosen(outcome.at);
    const status = outcome.kind === 'spoke' || closed ? talking() : null;
    if (date) {
      return book(date, outcome.note || 'Call', status);
    }
    if (booked && ukDay(booked) > ukDay(now) && !closed) {
      return step(booked, state.nextStepNote || 'Call', status);
    }
    return book(ukWorkingAt(now, 2, 10), 'Follow up after your call', status);
  }

  if (outcome.kind === 'seen') {
    logs.push({ action: 'seen', detail: 'No reply needed' });
    const date = chosen(outcome.at);
    if (date) {
      return book(date, outcome.note || 'Call', null);
    }
    // Closed sellers stay closed, and a date still to come still stands.
    if (closed || (booked && booked > now)) {
      return keep;
    }
    return book(ukAt(now, 7, 10), 'Check how they are getting on', null);
  }

  // A try: a call with no answer, or a message from us.
  if (state.status === 'new_lead') {
    const tries = chaseTries(
      [...state.activities, ...logs.map((l) => ({ ...l, createdAt: now }))],
      state.stageEnteredAt
    );
    const next = nextChaseStep(tries, now);
    const agreed =
      booked && booked > next.at && !CHASE_NOTE.test(state.nextStepNote ?? '');
    return agreed ? keep : step(next.at, next.note);
  }
  if (outcome.kind === 'no_answer') {
    if (closed) {
      return step(ukAt(now, 1, 10), 'Try again', talking());
    }
    // Ringing early for a call later today does not cancel that call.
    if (booked && booked.getTime() > now.getTime() + HOUR) {
      return keep;
    }
    return step(ukAt(now, 1, 10), 'Try again');
  }
  if (closed || (booked && booked > now)) {
    return keep;
  }
  return step(ukWorkingAt(now, 2, 10), 'Did they reply?');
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
  }),
  after: z.object({ status: z.enum(STATUSES), nextStepAt: dateOrNull }),
  logIds: z.array(z.string().max(60)).max(10),
  todoIds: z.array(z.string().max(60)).max(50),
});

export type UndoToken = z.infer<typeof undoSchema>;

export type Applied = {
  /** What happens next, in one plain line. */
  said: string;
  undo: UndoToken;
};

const SPACES = /\s+/;

/** One line for the toast: when this seller comes back. */
export function sayWhatNext(
  outcome: Outcome,
  after: { nextStepAt: Date | null; status: DealStatus },
  sellerName: string | null,
  tries: number,
  now: Date
): string {
  const first = sellerName?.trim().split(SPACES)[0] || null;
  const who = first ?? 'This seller';
  const next = after.nextStepAt;
  if (outcome.kind === 'close') {
    return `${who} is closed.`;
  }
  if (outcome.kind === 'not_now' && next) {
    return `We ask ${first ?? 'them'} again on ${ukDayTitle(next, now)}.`;
  }
  if (!next || after.status === 'completed') {
    return 'Saved.';
  }
  if (after.status === 'new_lead' && next <= now) {
    return `That was try ${tries}. Close ${first ?? 'them'}, or try once more.`;
  }
  const when = ukFuture(next, now);
  switch (outcome.kind) {
    case 'no_answer':
      return `Next try: ${when}.`;
    case 'whatsapp':
    case 'email_opened':
    case 'texted':
    case 'emailed':
      return `No reply? ${who} comes back ${when}.`;
    default:
      return `${who} is booked for ${when}.`;
  }
}

type Db = PrismaClient;

const PLAN = {
  select: { nextStepAt: true, nextStepNote: true, lostReason: true },
} satisfies Prisma.Deal$planArgs;

export async function applyOutcome(
  db: Db,
  input: { dealId: string; outcome: Outcome; userId: string; now?: Date }
): Promise<Applied> {
  const { dealId, outcome, userId } = input;
  const now = input.now ?? new Date();
  const deal = await db.deal.findUnique({
    where: { id: dealId },
    select: {
      status: true,
      stageEnteredAt: true,
      sellerName: true,
      plan: PLAN,
    },
  });
  if (!deal) {
    throw new Error('That card is gone.');
  }
  const [activities, todoIds] = await Promise.all([
    db.dealActivity.findMany({
      where: {
        dealId,
        action: 'contact',
        createdAt: { gte: deal.stageEnteredAt },
      },
      select: { action: true, detail: true, createdAt: true },
    }),
    openSellerTodos(db, dealId),
  ]);
  const before = {
    status: deal.status,
    stageEnteredAt: deal.stageEnteredAt,
    nextStepAt: deal.plan?.nextStepAt ?? null,
    nextStepNote: deal.plan?.nextStepNote ?? null,
    lostReason: deal.plan?.lostReason ?? null,
  };
  const change = decide({ ...before, activities }, outcome, now);

  const logs = change.logs.map((l, i) =>
    db.dealActivity.create({
      data: {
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
  if (change.status) {
    writes.push(
      db.deal.update({
        where: { id: dealId },
        data: { status: change.status, stageEnteredAt: now },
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
  if (todoIds.length > 0) {
    writes.push(
      db.founderAction.updateMany({
        where: { id: { in: todoIds } },
        data: { status: 'completed', resolvedBy: userId, resolvedAt: now },
      })
    );
  }
  // All or nothing: half a tap would leave a card moved with no date on it.
  const results = await db.$transaction<Prisma.PrismaPromise<unknown>[]>([
    ...logs,
    ...writes,
  ]);

  const after = {
    status: change.status ?? before.status,
    nextStepAt: change.plan ? change.plan.nextStepAt : before.nextStepAt,
  };
  const tries = chaseTries(
    [...activities, ...change.logs.map((l) => ({ ...l, createdAt: now }))],
    deal.stageEnteredAt
  );
  return {
    said: sayWhatNext(outcome, after, deal.sellerName, tries, now),
    undo: {
      dealId,
      before,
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
      data: { status: before.status, stageEnteredAt: before.stageEnteredAt },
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
