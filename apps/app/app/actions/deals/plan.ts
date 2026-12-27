'use server';

import { LOST_REASONS } from '@/lib/pipeline-stages';
import { Say } from '@/lib/say';
import { callReplaced, stepLog } from '@/lib/seller-outcome';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/**
 * A pipeline card's next step (what, and when) and, once lost, why.
 * The CRM rule: every open seller has a next step with a date, so nothing
 * goes quiet without someone deciding it should. What a call or a message
 * does to a card is in outcome.ts.
 */

/** The board, the card, Home and the red badge all show the next step. */
function refresh() {
  revalidatePath('/', 'layout');
}

export async function saveNextStep(
  dealId: string,
  input: { at: string | null; note: string }
): Promise<void> {
  const { userId } = await requireFounder();
  const at = input.at ? new Date(input.at) : null;
  if (at && Number.isNaN(at.getTime())) {
    throw new Say('Pick a date first.');
  }
  const note = input.note.trim().slice(0, 500) || null;

  const before = await database.deal.findUnique({
    where: { id: dealId },
    select: {
      calendlyEventAt: true,
      plan: { select: { nextStepAt: true, nextStepNote: true } },
    },
  });
  if (
    before?.plan &&
    callReplaced(
      before.calendlyEventAt,
      before.plan,
      { nextStepAt: at },
      new Date()
    )
  ) {
    await database.deal.update({
      where: { id: dealId },
      data: { calendlyEventAt: null },
    });
  }
  await database.dealPlan.upsert({
    where: { dealId },
    create: { dealId, nextStepAt: at, nextStepNote: note, updatedBy: userId },
    update: { nextStepAt: at, nextStepNote: note, updatedBy: userId },
  });
  await database.dealActivity.create({
    data: {
      dealId,
      action: 'next_step',
      detail: stepLog(at, note),
      userId,
    },
  });
  refresh();
}

export async function setLostReason(
  dealId: string,
  reason: string
): Promise<void> {
  const { userId } = await requireFounder();
  if (!(LOST_REASONS as readonly string[]).includes(reason)) {
    throw new Say('Pick one of the reasons.');
  }
  await database.dealPlan.upsert({
    where: { dealId },
    create: { dealId, lostReason: reason, updatedBy: userId },
    update: { lostReason: reason, updatedBy: userId },
  });
  await database.dealActivity.create({
    data: { dealId, action: 'lost_reason', detail: `Lost: ${reason}`, userId },
  });
  refresh();
}

/** Bring a parked ("Not now") or removed card back onto the board at Talking. */
export async function bringBack(dealId: string): Promise<void> {
  const { userId } = await requireFounder();
  await database.deal.update({
    where: { id: dealId },
    data: { status: 'contacted', stageEnteredAt: new Date() },
  });
  // Clear the reason and the old check-in: the screen asks for a fresh date
  // straight after (BringBackButton).
  await database.dealPlan
    .updateMany({
      where: { dealId },
      data: {
        lostReason: null,
        nextStepAt: null,
        nextStepNote: null,
        updatedBy: userId,
      },
    })
    .catch(() => undefined);
  await database.dealActivity.create({
    data: {
      dealId,
      action: 'brought_back',
      detail: 'Back on the board (Talking)',
      userId,
    },
  });
  refresh();
}
