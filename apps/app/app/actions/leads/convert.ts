'use server';

import { propertyFromLead } from '@/lib/lead-to-deal';
import { Say } from '@/lib/say';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/** Gives a scouted home its card in the Pipeline. Answers with the card's id. */
export async function convertLeadToDeal(
  leadId: string
): Promise<{ id: string }> {
  const { userId } = await requireFounder();

  const lead = await database.scoutLead.findUnique({
    where: { id: leadId },
  });

  if (!lead) throw new Say('That home is no longer on Scout.');
  if (lead.status === 'converted')
    throw new Say('That home is already in the Pipeline.');

  // One pipeline: if this property already has an open card (the owner
  // enquired themselves), the scouted lead joins that card instead of making
  // a second one. Matched on the resolved UPRN only, never on a guess.
  if (lead.uprn) {
    const open = await database.deal.findMany({
      where: {
        uprn: lead.uprn,
        status: { notIn: ['completed', 'rejected', 'withdrawn'] },
      },
      select: { id: true },
      take: 2,
    });
    if (open.length === 1) {
      await database.scoutLead.update({
        where: { id: leadId },
        data: { status: 'converted', convertedDealId: open[0].id },
      });
      await database.dealActivity.create({
        data: {
          dealId: open[0].id,
          action: 'scout_linked',
          detail: `Scout lead joined this card (score: ${lead.leadScore}, verdict: ${lead.verdict})`,
          userId,
        },
      });
      revalidatePath('/pipeline');
      revalidatePath('/leads');
      return { id: open[0].id };
    }
  }

  // Create deal from lead data
  const deal = await database.deal.create({
    data: {
      address: lead.address,
      postcode: lead.postcode,
      ...propertyFromLead(lead.rawPayload),
      sellerType:
        lead.leadType === 'probate'
          ? 'probate'
          : lead.leadType === 'chain_break'
            ? 'chain_break'
            : lead.leadType === 'repossession'
              ? 'repossession'
              : lead.leadType === 'short_lease'
                ? 'short_lease'
                : 'standard',
      source: 'scout_lead',
      track: lead.track,
      sellerName: lead.contactName,
      sellerEmail: lead.contactEmail,
      sellerPhone: lead.contactPhone,
      convertedFromLeadId: lead.id,
      // Same property, same ID — carried over as resolved, never re-guessed.
      uprn: lead.uprn,
      uprnConfidence: lead.uprnConfidence,
      uprnSources: lead.uprnSources,
      uprnReason: lead.uprnReason,
      uprnCheckedAt: lead.uprnCheckedAt,
    },
  });

  // Update lead status
  await database.scoutLead.update({
    where: { id: leadId },
    data: {
      status: 'converted',
      convertedDealId: deal.id,
    },
  });

  // Log activity
  await database.dealActivity.create({
    data: {
      dealId: deal.id,
      action: 'deal_created',
      detail: `Converted from scout lead (score: ${lead.leadScore}, verdict: ${lead.verdict})`,
      userId,
    },
  });

  revalidatePath('/pipeline');
  revalidatePath('/leads');
  revalidatePath('/');

  return { id: deal.id };
}
