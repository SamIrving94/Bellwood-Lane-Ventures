'use server';

import { giveItAFolder } from '@/lib/deal-folder';
import { isOfferSent } from '@/lib/offer-label';
import { OWN_STEPS } from '@/lib/pipeline-stages';
import { Say } from '@/lib/say';
import { type UndoToken, moveLog, nothingBooked } from '@/lib/seller-outcome';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import type { DealStatus } from '@repo/database/generated/client';
import { LEGAL_STEPS } from '@repo/database/legal-steps';
import { revalidatePath } from 'next/cache';

export type Moved = {
  /** Nothing is booked, so the screen asks for a date (STAGE_ASKS). */
  nothingBooked: boolean;
  /** For `undoLastOutcome`: a card dropped in the wrong place goes back. */
  undo: UndoToken;
};

/** Moves a card to another stage. */
export async function updateDealStatus(
  dealId: string,
  newStatus: DealStatus
): Promise<Moved> {
  const { userId } = await requireFounder();

  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: {
      status: true,
      stageEnteredAt: true,
      plan: {
        select: { nextStepAt: true, nextStepNote: true, lostReason: true },
      },
    },
  });
  if (!deal) {
    throw new Say('That seller is no longer in the app.');
  }
  const { status, stageEnteredAt, plan } = deal;
  // The offer went out, so "Send the offer" is done.
  const offerDone =
    isOfferSent(newStatus) && plan?.nextStepNote === OWN_STEPS.sendOffer;

  // All or nothing: a card that moved with no line about it cannot be undone.
  const [moved] = await database.$transaction([
    database.dealActivity.create({
      data: {
        dealId,
        action: 'status_change',
        detail: moveLog(status, newStatus),
        userId,
      },
      select: { id: true },
    }),
    database.deal.update({
      where: { id: dealId },
      data: { status: newStatus, stageEnteredAt: new Date() },
      select: { id: true },
    }),
    ...(offerDone
      ? [
          database.dealPlan.update({
            where: { dealId },
            data: { nextStepAt: null, nextStepNote: null, updatedBy: userId },
          }),
        ]
      : []),
    // Agreed starts the legal clock: seed the checklist so the legal-chaser
    // cron has something to drive. (dealId, stepKey) is unique, so a second
    // time adds nothing.
    ...(newStatus === 'under_offer'
      ? [
          database.legalStep.createMany({
            data: LEGAL_STEPS.map((s) => ({ dealId, stepKey: s.key })),
            skipDuplicates: true,
          }),
        ]
      : []),
  ]);

  await giveItAFolder(dealId, newStatus);
  revalidatePath('/', 'layout');
  const nextStepAt = plan?.nextStepAt ?? null;
  return {
    nothingBooked: nothingBooked(plan),
    undo: {
      dealId,
      before: {
        status,
        stageEnteredAt,
        nextStepAt,
        nextStepNote: plan?.nextStepNote ?? null,
        lostReason: plan?.lostReason ?? null,
      },
      after: { status: newStatus, nextStepAt: offerDone ? null : nextStepAt },
      logIds: [moved.id],
      todoIds: [],
    },
  };
}
