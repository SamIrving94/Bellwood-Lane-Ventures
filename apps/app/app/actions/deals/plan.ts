'use server';

import {
  CHASE_LIMIT,
  LOST_REASONS,
  NOT_NOW,
  NOT_NOW_CHOICES,
  chaseTries,
  isChaseTry,
  nextChaseStep,
} from '@/lib/pipeline-stages';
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
  // A try on a New seller books the next try (chase steps). Never fatal:
  // the tap is logged whatever happens here.
  if (isChaseTry({ action: 'contact', detail: label })) {
    await bookNextChase(dealId, userId).catch(() => undefined);
  }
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

/**
 * "Not now": park a seller who is not ready, with a check-in date. The card
 * leaves the board (Withdrawn, reason "Not now") and the check-in is its
 * next step, so it comes back on Today on that date. Nothing is sent.
 */
export async function parkCard(dealId: string, months: number): Promise<void> {
  const { userId } = await requireFounder();
  if (!NOT_NOW_CHOICES.some((c) => c.months === months)) {
    throw new Error('Pick 1, 3 or 6 months');
  }
  const at = new Date();
  at.setMonth(at.getMonth() + months);
  at.setHours(10, 0, 0, 0);
  const note = 'Check in: still thinking of selling?';
  // The plan first: if DealPlan is unavailable, the card stays on the board
  // rather than vanishing with no check-in date.
  await database.dealPlan.upsert({
    where: { dealId },
    create: {
      dealId,
      lostReason: NOT_NOW,
      nextStepAt: at,
      nextStepNote: note,
      updatedBy: userId,
    },
    update: {
      lostReason: NOT_NOW,
      nextStepAt: at,
      nextStepNote: note,
      updatedBy: userId,
    },
  });
  await database.deal.update({
    where: { id: dealId },
    data: { status: 'withdrawn', stageEnteredAt: new Date() },
  });
  await database.dealActivity.create({
    data: {
      dealId,
      action: 'not_now',
      detail: `Not now. Check in ${at.toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Europe/London' })}`,
      userId,
    },
  });
  refresh(dealId);
}

/** Bring a parked ("Not now") or removed card back onto the board at Talking. */
export async function bringBack(dealId: string): Promise<void> {
  const { userId } = await requireFounder();
  await database.deal.update({
    where: { id: dealId },
    data: { status: 'contacted', stageEnteredAt: new Date() },
  });
  // Clear the reason and the old check-in, so the card asks for a fresh
  // next step ("No next step") instead of showing a stale one.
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
  refresh(dealId);
}

/**
 * Chase steps (founders, 20 Dec 2026): after each try on a New seller, set
 * the next step to the next try (tomorrow, then in 3 days), and after the
 * third, to "close it?". Leaves a next step alone when a person booked one
 * further ahead (a call back they agreed, say).
 */
const CHASE_NOTE = /^(2nd|3rd) try$/;

async function bookNextChase(dealId: string, userId: string): Promise<void> {
  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: { status: true, stageEnteredAt: true },
  });
  if (deal?.status !== 'new_lead') {
    return;
  }
  const activities = await database.dealActivity.findMany({
    where: {
      dealId,
      action: 'contact',
      createdAt: { gte: deal.stageEnteredAt },
    },
    select: { action: true, detail: true, createdAt: true },
  });
  const tries = chaseTries(activities, deal.stageEnteredAt);
  const step = nextChaseStep(tries);
  const plan = await database.dealPlan.findUnique({
    where: { dealId },
    select: { nextStepAt: true, nextStepNote: true },
  });
  const personBooked =
    plan?.nextStepAt &&
    plan.nextStepAt > step.at &&
    !CHASE_NOTE.test(plan.nextStepNote ?? '');
  if (personBooked) {
    return;
  }
  await database.dealPlan.upsert({
    where: { dealId },
    create: {
      dealId,
      nextStepAt: step.at,
      nextStepNote: step.note,
      updatedBy: userId,
    },
    update: { nextStepAt: step.at, nextStepNote: step.note, updatedBy: userId },
  });
}

/**
 * Close a seller we could not reach after the three tries: Lost, reason
 * "No reply". Soft like every close: "Bring back" undoes it.
 */
export async function closeAsNoReply(dealId: string): Promise<void> {
  const { userId } = await requireFounder();
  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: { status: true, stageEnteredAt: true },
  });
  if (!deal || deal.status !== 'new_lead') {
    throw new Error('Only a New seller can be closed as No reply');
  }
  const activities = await database.dealActivity.findMany({
    where: {
      dealId,
      action: 'contact',
      createdAt: { gte: deal.stageEnteredAt },
    },
    select: { action: true, detail: true, createdAt: true },
  });
  if (chaseTries(activities, deal.stageEnteredAt) < CHASE_LIMIT) {
    throw new Error(`Try them ${CHASE_LIMIT} times first`);
  }
  await database.deal.update({
    where: { id: dealId },
    data: { status: 'rejected', stageEnteredAt: new Date() },
  });
  await database.dealPlan
    .upsert({
      where: { dealId },
      create: { dealId, lostReason: 'No reply', updatedBy: userId },
      update: {
        lostReason: 'No reply',
        nextStepAt: null,
        nextStepNote: null,
        updatedBy: userId,
      },
    })
    .catch(() => undefined);
  await database.dealActivity.create({
    data: {
      dealId,
      action: 'lost_reason',
      detail: `Lost: No reply after ${CHASE_LIMIT} tries`,
      userId,
    },
  });
  refresh(dealId);
}
