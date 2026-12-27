'use server';

import { Say } from '@/lib/say';
import { isEmail } from '@/lib/words';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { recordDealUpdate } from '@repo/deal-updates';
import { revalidatePath } from 'next/cache';

/**
 * B-3 — register an investor's interest in a released deal. The interest row
 * doubles as the notification subscription: with notify=true the investor
 * receives live DealUpdate emails (B-2). A deal must be released to the feed
 * first (Kept has passed on it for its own book).
 */
export async function registerInvestorInterest(
  dealId: string,
  investorName: string,
  investorEmail: string,
  note?: string,
  notify = true
) {
  const { userId } = await requireFounder();

  if (!investorName.trim()) throw new Say('Add the investor’s name first.');
  if (!isEmail(investorEmail)) {
    throw new Say('That email looks wrong.');
  }

  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: {
      id: true,
      releasedForResale: true,
      investorPack: { select: { id: true } },
    },
  });
  if (!deal) throw new Say('That seller is no longer in the app.');
  if (!deal.releasedForResale && !deal.investorPack) {
    throw new Say('Pass it to investors, or build an investor pack, first.');
  }

  await database.investorInterest.upsert({
    where: {
      dealId_investorEmail: {
        dealId,
        investorEmail: investorEmail.trim().toLowerCase(),
      },
    },
    create: {
      dealId,
      investorName: investorName.trim(),
      investorEmail: investorEmail.trim().toLowerCase(),
      note: note?.trim().slice(0, 1000) || null,
      notify,
      createdBy: userId,
    },
    update: {
      investorName: investorName.trim(),
      note: note?.trim().slice(0, 1000) || null,
      notify,
    },
  });

  revalidatePath(`/deals/${dealId}`);
  revalidatePath('/investors');

  return { ok: true };
}

export async function removeInvestorInterest(interestId: string) {
  const { userId } = await requireFounder();

  const interest = await database.investorInterest.findUnique({
    where: { id: interestId },
    select: { dealId: true },
  });
  if (!interest) throw new Say('That investor is not on the list any more.');

  await database.investorInterest.delete({ where: { id: interestId } });

  revalidatePath(`/deals/${interest.dealId}`);
  revalidatePath('/investors');

  return { ok: true };
}

/**
 * B-2 — post a progress update to every subscribed investor on a released
 * deal. Reuses the canonical recordDealUpdate plumbing: it records a timeline
 * event and emails the recipient list. We pass the investor emails via
 * notifyOverride (so the seller is NOT emailed) and use `internal` visibility
 * so the note never shows on the seller-facing /track page.
 */
export async function postInvestorUpdate(
  dealId: string,
  title: string,
  detail?: string
) {
  const { userId } = await requireFounder();

  if (!title.trim()) throw new Say('Add a short headline for the update.');

  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: {
      id: true,
      releasedForResale: true,
      investorPack: { select: { status: true } },
    },
  });
  if (!deal) throw new Say('That seller is no longer in the app.');
  if (!deal.releasedForResale && deal.investorPack?.status !== 'live') {
    throw new Say('Pass it to investors, or send the pack, first.');
  }

  const subscribers = await database.investorInterest.findMany({
    where: { dealId, notify: true },
    select: { investorEmail: true },
  });
  const recipients = subscribers.map((s) => s.investorEmail);

  if (recipients.length === 0) {
    throw new Say('Nobody has asked for updates yet.');
  }

  const result = await recordDealUpdate({
    dealId,
    kind: 'note',
    title: title.trim().slice(0, 140),
    detail: detail?.trim().slice(0, 2000),
    visibility: 'internal',
    notifyOverride: recipients,
    notifiedBy: userId,
  });

  await database.dealActivity.create({
    data: {
      dealId,
      action: 'investor_update_sent',
      detail: `Sent "${title.trim()}" to ${result.notifiedTo.length} investor(s).`,
      userId,
    },
  });

  revalidatePath(`/deals/${dealId}`);

  return { notified: result.notifiedTo.length };
}
