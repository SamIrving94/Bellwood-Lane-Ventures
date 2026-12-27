'use server';

import { randomBytes } from 'node:crypto';
import { Say } from '@/lib/say';
import { ukWhen } from '@/lib/uk-time';
import { isStepFor, stepForViewing } from '@/lib/viewing-step';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { greetingName } from '@repo/database/person-name';
import { sendEmail } from '@repo/email';
import { syncViewingToCalendar } from '@repo/google';
import { log } from '@repo/observability/log';
import { revalidatePath } from 'next/cache';

const webUrl = () => process.env.NEXT_PUBLIC_WEB_URL || 'http://localhost:3001';
const appUrl = () => process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Mirror the viewing into the Kept Google calendar (plus the "offer due"
// marker two working days later). Best effort: a Google outage must never
// stop a viewing being booked or cancelled. The google-sync cron re-runs
// this for recently changed viewings, so a miss here heals itself.
const mirrorToCalendar = async (viewingId: string) => {
  try {
    await syncViewingToCalendar(viewingId, appUrl());
  } catch (err) {
    log.warn('viewing calendar sync failed', {
      viewingId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};

const readStep = (dealId: string) =>
  database.dealPlan.findUnique({
    where: { dealId },
    select: { nextStepAt: true, nextStepNote: true },
  });

/** A viewing with a time becomes the seller's next step. */
const bookTheStep = async (
  dealId: string,
  viewing: { at: Date; who: string | null },
  updatedBy: string
) => {
  const step = stepForViewing(new Date(), viewing, await readStep(dealId));
  if (step) {
    await database.dealPlan.upsert({
      where: { dealId },
      create: { dealId, ...step, updatedBy },
      update: { ...step, updatedBy },
    });
  }
};

/** Cancelled: its step goes too, so the seller is back on the list. */
const dropTheStep = async (dealId: string, at: Date | null) => {
  if (isStepFor(at, await readStep(dealId))) {
    await database.dealPlan.update({
      where: { dealId },
      data: { nextStepAt: null, nextStepNote: null },
    });
  }
};

/**
 * Books a viewing: makes the link to the report form, and emails it to the
 * builder who is going. Says whether that email went, because the link then has
 * to be sent by hand.
 */
export async function assignViewing(
  dealId: string,
  input: {
    partnerId: string | null;
    scheduledAt: string | null; // ISO from the form, or null = partner arranges
    accessNotes: string | null;
  }
) {
  const { userId } = await requireFounder();

  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: { id: true, address: true, postcode: true },
  });
  if (!deal) throw new Say('That seller is no longer in the app.');

  const token = randomBytes(18).toString('base64url');

  const viewing = await database.viewing.create({
    data: {
      dealId,
      partnerId: input.partnerId,
      token,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      accessNotes: input.accessNotes?.trim() || null,
      status: input.scheduledAt ? 'scheduled' : 'requested',
    },
    include: { partner: { select: { name: true, email: true } } },
  });

  await database.dealActivity.create({
    data: {
      dealId,
      action: 'viewing_assigned',
      detail: viewing.partner
        ? `Viewing assigned to ${viewing.partner.name}`
        : 'Viewing link created (no partner yet)',
      userId,
    },
  });

  const link = `${webUrl()}/viewing/${token}`;

  let emailed = false;
  if (viewing.partner?.email) {
    // To somebody who works with us, not a seller, so it goes straight out.
    emailed = await sendEmail({
      to: viewing.partner.email,
      subject: `Viewing request: ${deal.address}, ${deal.postcode}`,
      text: [
        `Hi ${greetingName(viewing.partner.name) ?? 'there'},`,
        '',
        `Can you view ${deal.address}, ${deal.postcode} for us?`,
        viewing.scheduledAt
          ? `Proposed time: ${ukWhen(viewing.scheduledAt)}`
          : 'Please agree a time with them. The details are below.',
        input.accessNotes ? `Access: ${input.accessNotes}` : null,
        '',
        'Fill in this short form on your phone while you look round:',
        link,
        '',
        'Thanks,',
        'Kept',
      ]
        .filter((l) => l !== null)
        .join('\n'),
    }).then(
      (r) => !r.skipped,
      () => false
    );
  }

  if (viewing.scheduledAt) {
    await bookTheStep(
      dealId,
      { at: viewing.scheduledAt, who: viewing.partner?.name ?? null },
      userId
    );
  }
  await mirrorToCalendar(viewing.id);

  revalidatePath('/', 'layout');
  return { link, emailed };
}

export async function cancelViewing(viewingId: string) {
  const { userId } = await requireFounder();

  const viewing = await database.viewing.update({
    where: { id: viewingId },
    data: { status: 'cancelled' },
    select: { dealId: true, scheduledAt: true },
  });

  await database.dealActivity.create({
    data: { dealId: viewing.dealId, action: 'viewing_cancelled', userId },
  });

  await dropTheStep(viewing.dealId, viewing.scheduledAt);
  await mirrorToCalendar(viewingId);

  revalidatePath('/', 'layout');
}

/**
 * Founder has read the report and acted on it (confirmed or adjusted the
 * offer). Closes the loop: marks the viewing reviewed and completes the
 * matching Action Centre card.
 */
export async function markViewingReviewed(viewingId: string) {
  const { userId } = await requireFounder();

  const viewing = await database.viewing.update({
    where: { id: viewingId },
    data: { status: 'reviewed', reviewedBy: userId, reviewedAt: new Date() },
    select: { dealId: true },
  });

  await database.founderAction.updateMany({
    where: { dedupKey: `viewing:${viewingId}:submitted`, status: 'pending' },
    data: { status: 'completed', resolvedBy: userId, resolvedAt: new Date() },
  });

  revalidatePath(`/deals/${viewing.dealId}`);
  revalidatePath('/');
}
