'use server';

import { randomBytes } from 'node:crypto';
import { hasLlmProvider } from '@repo/ai/claude';
import { photoReadFields, screenPropertyCondition } from '@repo/auctions';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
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

/**
 * Assign a viewing to a field partner. Creates the magic-link report form and
 * emails it to the partner (graceful skip when Resend isn't configured — the
 * link is always shown on the deal page so it can be WhatsApped instead).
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
  if (!deal) throw new Error('Deal not found');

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

  if (viewing.partner?.email) {
    // Partner-facing, not vendor-facing — safe to send directly.
    await sendEmail({
      to: viewing.partner.email,
      subject: `Viewing request: ${deal.address}, ${deal.postcode}`,
      text: [
        `Hi ${viewing.partner.name.split(' ')[0]},`,
        '',
        `Can you view ${deal.address}, ${deal.postcode} for us?`,
        viewing.scheduledAt
          ? `Proposed time: ${viewing.scheduledAt.toLocaleString('en-GB')}`
          : 'Timing: please arrange directly — details below.',
        input.accessNotes ? `Access: ${input.accessNotes}` : null,
        '',
        'Fill in the report on your phone while you walk the property:',
        link,
        '',
        'Thanks — Kept',
      ]
        .filter((l) => l !== null)
        .join('\n'),
    }).catch(() => {
      // Email is best-effort; the link on the deal page is the fallback.
    });
  }

  await mirrorToCalendar(viewing.id);

  revalidatePath(`/deals/${dealId}`);
  return { viewingId: viewing.id, link };
}

export async function cancelViewing(viewingId: string) {
  const { userId } = await requireFounder();

  const viewing = await database.viewing.update({
    where: { id: viewingId },
    data: { status: 'cancelled' },
    select: { dealId: true },
  });

  await database.dealActivity.create({
    data: { dealId: viewing.dealId, action: 'viewing_cancelled', userId },
  });

  await mirrorToCalendar(viewingId);

  revalidatePath(`/deals/${viewing.dealId}`);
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

/**
 * Read the condition from ALL the viewing's photos (up to ten), as a second
 * opinion beside the partner's own scores. Founder-pressed, never automatic:
 * it sends the photos from inside a seller's home to the AI model, once,
 * when the founder asks (founder, 13 Dec 2026: "add it to the auction lots
 * and viewings").
 *
 * Shown only. It changes no score, valuation or offer. The partner's
 * report and the founder's own eye still decide.
 */
export async function readViewingPhotos(
  viewingId: string
): Promise<{ outcome: 'read' | 'no_photos' | 'failed'; message: string }> {
  await requireFounder();

  const viewing = await database.viewing.findUnique({
    where: { id: viewingId },
    select: {
      id: true,
      dealId: true,
      photos: true,
      deal: { select: { address: true } },
    },
  });
  if (!viewing) {
    throw new Error('Viewing not found');
  }
  if (viewing.photos.length === 0) {
    return { outcome: 'no_photos', message: 'This report has no photos.' };
  }
  if (!hasLlmProvider()) {
    return {
      outcome: 'failed',
      message: 'No AI model key is set, so the photos cannot be read.',
    };
  }

  const assessment = await screenPropertyCondition({
    ref: `viewing:${viewing.id}`,
    address: viewing.deal.address,
    photoUrls: viewing.photos,
  });
  const data = photoReadFields(assessment, viewing.photos.length);
  const { outcome } = data;
  try {
    await database.photoConditionRead.upsert({
      where: {
        subject_subjectId: { subject: 'viewing', subjectId: viewing.id },
      },
      create: { subject: 'viewing', subjectId: viewing.id, ...data },
      // A failed retry keeps an earlier good read: it only counts the try.
      update: assessment
        ? { ...data, attempts: { increment: 1 } }
        : { attempts: { increment: 1 } },
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    log.warn('viewing photo read not stored', {
      viewingId,
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      outcome: 'failed',
      message:
        code === 'P2021'
          ? 'The photo-read table does not exist yet. Run pnpm migrate, then try again.'
          : 'The read could not be saved. Try again.',
    };
  }

  revalidatePath(`/deals/${viewing.dealId}`);
  return assessment
    ? {
        outcome,
        message: `Read ${assessment.photoCount} of ${viewing.photos.length} photos.`,
      }
    : {
        outcome,
        message:
          'The photos could not be read. Phone photos over 5 MB and HEIC photos are skipped. Try again later.',
      };
}
