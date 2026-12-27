import type { PrismaClient } from './generated/client';
import { moveNewCardToTalking } from './pipeline';

/**
 * A call the seller booked for themselves, on Ant's Google booking page or
 * through Calendly, put on their pipeline card.
 *
 * The call becomes the card's next step. So the seller is off "who needs
 * you" until the call, and on it that day. Until 24 Dec 2026 a booked call
 * moved the card to Talking and left "No next step", so somebody who had
 * just picked a time still showed as a person to chase.
 *
 * Nothing here contacts anyone. The client is passed in, as in pipeline.ts.
 */

type Db = Pick<PrismaClient, 'deal' | 'dealActivity' | 'dealPlan'>;

/** How the step it books starts, so a moved call replaces its own step. */
export const BOOKED_CALL_NOTE = 'Call: they booked it';

/** Whether a card's next step is a call they booked. */
export const isBookedCall = (note: string | null | undefined): boolean =>
  note?.startsWith(BOOKED_CALL_NOTE) ?? false;

/** A chase the app planned (nextChaseStep). A booked call makes it stale. */
const CHASE_NOTE = /^(2nd try|3rd try|No reply after)/;

const when = (d: Date) =>
  d.toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export async function bookCallOnCard(
  db: Db,
  dealId: string,
  call: {
    /** Null when the booking did not say. Then only the log is written. */
    at: Date | null;
    /** They changed the time of a call they had. */
    moved?: boolean;
    now?: Date;
  }
): Promise<void> {
  const { at, moved = false } = call;
  const now = call.now ?? new Date();
  await moveNewCardToTalking(db, dealId, 'seller booked a call');
  const did = moved ? 'They moved their call' : 'They booked a call';
  await db.dealActivity.create({
    data: {
      dealId,
      action: 'call_booked',
      detail: at ? `${did}: ${at.toISOString()}` : did,
    },
  });
  if (!at) {
    return;
  }
  await db.deal.update({
    where: { id: dealId },
    data: { calendlyEventAt: at },
  });

  const plan = await db.dealPlan.findUnique({
    where: { dealId },
    select: { nextStepAt: true, nextStepNote: true },
  });
  const step = plan?.nextStepAt ?? null;
  const note = plan?.nextStepNote ?? '';
  const ours = isBookedCall(note);
  // A date one of us picked, still to come: a viewing, say.
  const planned = step && step > now && !ours && !CHASE_NOTE.test(note);
  if (planned && step <= at) {
    return;
  }
  const nextStepNote = planned
    ? `${BOOKED_CALL_NOTE}. Then: ${note || 'Call'}, ${when(step)}`
    : BOOKED_CALL_NOTE;
  await db.dealPlan.upsert({
    where: { dealId },
    create: { dealId, nextStepAt: at, nextStepNote },
    update: { nextStepAt: at, nextStepNote },
  });
}

/**
 * The call is off. The step goes with it. When they cancelled, the log line
 * puts them back on the list as somebody who got in touch; when we did, they
 * are back on it with no next step.
 */
export async function cancelCallOnCard(
  db: Db,
  dealId: string,
  /** One of us can't do it: what the log says, and who. */
  by?: { ours: string; userId: string | null }
): Promise<void> {
  await db.dealActivity.create({
    data: by
      ? { dealId, action: 'call_declined', detail: by.ours, userId: by.userId }
      : {
          dealId,
          action: 'call_cancelled',
          detail: 'They cancelled the call',
        },
  });
  await db.deal.update({
    where: { id: dealId },
    data: { calendlyEventAt: null },
  });
  await db.dealPlan.updateMany({
    where: { dealId, nextStepNote: { startsWith: BOOKED_CALL_NOTE } },
    data: { nextStepAt: null, nextStepNote: null },
  });
}
