import { clockWords } from '@repo/calendly/slots';
import { readCalls } from '@repo/calendly/calls';
import { database } from '@repo/database';
import { CLOSED_DEAL_STATUSES } from '@repo/database/pipeline';
import { isAnyTime, isViewingStep } from '@repo/database/steps';
import { type AlertDeal, dueAlert, pushToFounders } from '@repo/push';

/**
 * A buzz ten minutes before a call or a viewing (Sam, 27 Dec 2026), and one
 * more a quarter of an hour after a call nobody has said anything about.
 * Only for a time somebody agreed. A step the app booked by itself has a day
 * and no clock, and never buzzes.
 */

const MINUTE_MS = 60_000;
const SOON_MS = 10 * MINUTE_MS;
const AFTER_MS = 15 * MINUTE_MS;
/** A run that comes late still buzzes, up to here. Then it is old news. */
const SOON_UNTIL_MS = 10 * MINUTE_MS;
const AFTER_UNTIL_MS = 60 * MINUTE_MS;

const SENT_KEY = 'calls.buzzed';
const KEEP_MS = 24 * 60 * MINUTE_MS;

export type DueCard = AlertDeal & {
  calendlyEventAt: Date | null;
  plan: { nextStepAt: Date | null; nextStepNote: string | null } | null;
};

export type Due = {
  card: DueCard;
  at: Date;
  what: 'Call' | 'Viewing';
  when: 'soon' | 'after';
};

/** Which buzz a card is due this minute, if any. Pure. */
export function dueNow(card: DueCard, now: Date): Due[] {
  const { plan, calendlyEventAt } = card;
  const note = plan?.nextStepNote ?? null;
  const step = plan?.nextStepAt && !isAnyTime(note) ? plan.nextStepAt : null;
  const what = step && isViewingStep(note) ? 'Viewing' : 'Call';
  const out: Due[] = [];
  const add = (at: Date, kind: Due['what'], isStep: boolean) => {
    const past = now.getTime() - at.getTime();
    if (past >= -SOON_MS && past < SOON_UNTIL_MS) {
      out.push({ card, at, what: kind, when: 'soon' });
    } else if (
      // Saying how it went changes the step, so an old one means nobody has.
      isStep &&
      kind === 'Call' &&
      past >= AFTER_MS &&
      past < AFTER_UNTIL_MS
    ) {
      out.push({ card, at, what: kind, when: 'after' });
    }
  };
  if (step) {
    add(step, what, true);
  }
  // A booked call with something else to do before it.
  if (calendlyEventAt && calendlyEventAt.getTime() !== step?.getTime()) {
    add(calendlyEventAt, 'Call', false);
  }
  return out;
}

export const buzzKey = (d: Due): string =>
  `${d.card.id}:${d.at.toISOString()}:${d.when}`;

export async function buzzForCalls(now: Date = new Date()): Promise<number> {
  const window = {
    gte: new Date(now.getTime() - AFTER_UNTIL_MS),
    lte: new Date(now.getTime() + SOON_MS),
  };
  const cards = await database.deal.findMany({
    where: {
      status: { notIn: CLOSED_DEAL_STATUSES },
      OR: [
        { calendlyEventAt: window },
        { plan: { is: { nextStepAt: window } } },
      ],
    },
    select: {
      id: true,
      sellerName: true,
      postcode: true,
      calendlyEventAt: true,
      plan: { select: { nextStepAt: true, nextStepNote: true } },
    },
  });
  const due = cards.flatMap((c) => dueNow(c, now));
  if (due.length === 0) {
    return 0;
  }
  const row = await database.setting.findUnique({ where: { key: SENT_KEY } });
  const before = (row?.value ?? {}) as Record<string, string>;
  const fresh = due.filter((d) => !before[buzzKey(d)]);
  if (fresh.length === 0) {
    return 0;
  }
  // Written first: a buzz lost is better than one every minute.
  const old = now.getTime() - KEEP_MS;
  const value = Object.fromEntries([
    ...Object.entries(before).filter(([, t]) => Date.parse(t) > old),
    ...fresh.map((d) => [buzzKey(d), now.toISOString()]),
  ]);
  await database.setting.upsert({
    where: { key: SENT_KEY },
    create: { key: SENT_KEY, value },
    update: { value },
  });
  const held = new Set(
    (await readCalls(database))
      .filter((c) => c.record.status === 'held')
      .map((c) => `${c.dealId}:${c.record.at}`)
  );
  for (const d of fresh) {
    await pushToFounders(
      dueAlert(d.card, {
        what: d.what,
        when: d.when,
        clock: clockWords(d.at),
        unconfirmed: held.has(`${d.card.id}:${d.at.toISOString()}`),
      })
    );
  }
  return fresh.length;
}
