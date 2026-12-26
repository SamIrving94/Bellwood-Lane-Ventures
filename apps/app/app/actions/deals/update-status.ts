'use server';

import { Say } from '@/lib/say';
import { type UndoToken, nothingBooked } from '@/lib/seller-outcome';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import type { DealStatus } from '@repo/database/generated/client';
import { LEGAL_STEPS } from '@repo/database/legal-steps';
import { ensureDealFolder } from '@repo/google';
import { log } from '@repo/observability/log';
import { revalidatePath } from 'next/cache';

const DRIVE_FOLDER_STAGES = new Set<DealStatus>([
  'valuation',
  'offer_made',
  'under_offer',
  'exchanged',
]);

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
    throw new Say('That card is gone.');
  }
  const { status, stageEnteredAt, plan } = deal;

  // All or nothing: a card that moved with no line about it cannot be undone.
  const [moved] = await database.$transaction([
    database.dealActivity.create({
      data: {
        dealId,
        action: 'status_change',
        detail: `Moved from ${status.replace('_', ' ')} to ${newStatus.replace('_', ' ')}`,
        userId,
      },
      select: { id: true },
    }),
    database.deal.update({
      where: { id: dealId },
      data: { status: newStatus, stageEnteredAt: new Date() },
      select: { id: true },
    }),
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

  // From the viewing onwards a deal collects paperwork, so it gets its Drive
  // folder (Photos, Legal, Offer, Comps). Skips when Google is not
  // connected; never blocks the move.
  if (DRIVE_FOLDER_STAGES.has(newStatus)) {
    await ensureDealFolder(dealId).catch((err) => {
      log.warn('deal drive folder failed', {
        dealId,
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }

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
      after: { status: newStatus, nextStepAt },
      logIds: [moved.id],
      todoIds: [],
    },
  };
}
