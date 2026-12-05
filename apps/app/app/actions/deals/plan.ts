'use server';

import { LOST_REASONS } from '@/lib/pipeline-stages';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/**
 * A pipeline card's next step (what, and when) and, once lost, why.
 * The CRM rule: every open seller has a next step with a date, so nothing
 * goes quiet without someone deciding it should.
 */

function refresh(dealId: string) {
  revalidatePath('/pipeline');
  revalidatePath(`/deals/${dealId}`);
  revalidatePath('/');
}

export async function saveNextStep(
  dealId: string,
  input: { at: string | null; note: string }
): Promise<void> {
  const { userId } = await requireFounder();
  const at = input.at ? new Date(input.at) : null;
  if (at && Number.isNaN(at.getTime())) {
    throw new Error('Pick a valid date');
  }
  const note = input.note.trim().slice(0, 500) || null;

  await database.dealPlan.upsert({
    where: { dealId },
    create: { dealId, nextStepAt: at, nextStepNote: note, updatedBy: userId },
    update: { nextStepAt: at, nextStepNote: note, updatedBy: userId },
  });
  await database.dealActivity.create({
    data: {
      dealId,
      action: 'next_step',
      detail: at
        ? `Next step ${at.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' })}${note ? `: ${note}` : ''}`
        : 'Next step cleared',
      userId,
    },
  });
  refresh(dealId);
}

export async function setLostReason(
  dealId: string,
  reason: string
): Promise<void> {
  const { userId } = await requireFounder();
  if (!(LOST_REASONS as readonly string[]).includes(reason)) {
    throw new Error('Unknown reason');
  }
  await database.dealPlan.upsert({
    where: { dealId },
    create: { dealId, lostReason: reason, updatedBy: userId },
    update: { lostReason: reason, updatedBy: userId },
  });
  await database.dealActivity.create({
    data: { dealId, action: 'lost_reason', detail: `Lost: ${reason}`, userId },
  });
  refresh(dealId);
}

/**
 * Log a call or message in one tap, from the card's contact buttons. WhatsApp
 * and email are logged as "opened": we see the tap, not whether it was sent.
 */
export async function logContact(
  dealId: string,
  kind: 'call_answered' | 'call_no_answer' | 'whatsapp' | 'email'
): Promise<void> {
  const { userId } = await requireFounder();
  const label = {
    call_answered: 'Called, spoke to them',
    call_no_answer: 'Called, no answer',
    whatsapp: 'Opened WhatsApp',
    email: 'Opened email',
  }[kind];
  await database.dealActivity.create({
    data: { dealId, action: 'contact', detail: label, userId },
  });
  // First real conversation moves a New card to Talking by itself.
  if (kind === 'call_answered') {
    const moved = await database.deal.updateMany({
      where: { id: dealId, status: 'new_lead' },
      data: { status: 'contacted', stageEnteredAt: new Date() },
    });
    if (moved.count > 0) {
      await database.dealActivity.create({
        data: {
          dealId,
          action: 'status_change',
          detail: 'Moved from New to Talking (call answered)',
          userId,
        },
      });
    }
  }
  refresh(dealId);
}

/**
 * Take a card off the board (spam, a test, a duplicate, not for us). Soft on
 * purpose: the card moves to "Lost & done" as Withdrawn with its reason, and
 * nothing is deleted, so a slip is undone by moving it back from the card.
 */
export async function removeFromPipeline(
  dealId: string,
  reason: string
): Promise<void> {
  const { userId } = await requireFounder();
  if (!(LOST_REASONS as readonly string[]).includes(reason)) {
    throw new Error('Unknown reason');
  }
  await database.deal.update({
    where: { id: dealId },
    data: { status: 'withdrawn', stageEnteredAt: new Date() },
  });
  // The reason lives in DealPlan. Never let it block the removal itself.
  await database.dealPlan
    .upsert({
      where: { dealId },
      create: { dealId, lostReason: reason, updatedBy: userId },
      update: { lostReason: reason, updatedBy: userId },
    })
    .catch(() => undefined);
  await database.dealActivity.create({
    data: {
      dealId,
      action: 'removed',
      detail: `Removed from the pipeline: ${reason}`,
      userId,
    },
  });
  refresh(dealId);
}
