'use server';

import { Say } from '@/lib/say';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import {
  SELLER_SITUATION_TO_TYPE,
  sourceForQuote,
} from '@repo/database/pipeline';
import { recordDealUpdate } from '@repo/deal-updates';
import { revalidatePath } from 'next/cache';

async function requireUser(): Promise<string> {
  const { userId } = await requireFounder();
  return userId;
}

export async function acceptQuote(quoteRequestId: string): Promise<void> {
  const userId = await requireUser();

  const quote = await database.quoteRequest.findUnique({
    where: { id: quoteRequestId },
    include: { offer: true },
  });
  if (!quote) throw new Say('That enquiry is gone.');
  if (!quote.offer) throw new Say('There is no offer to accept yet.');

  await database.quoteRequest.update({
    where: { id: quoteRequestId },
    data: { status: 'accepted' },
  });
  await database.quoteOffer.update({
    where: { id: quote.offer.id },
    data: { acceptedAt: new Date() },
  });

  await recordDealUpdate({
    quoteRequestId,
    kind: 'offer_accepted',
    title: 'Cash offer accepted by Kept',
    detail: `We've confirmed acceptance. Solicitors will be instructed within 24 hours and you'll see the next update here.`,
    notifiedBy: userId,
  });

  revalidatePath('/quotes');
  revalidatePath(`/quotes/${quoteRequestId}`);
}

export async function declineQuote(quoteRequestId: string): Promise<void> {
  const userId = await requireUser();

  await database.quoteRequest.update({
    where: { id: quoteRequestId },
    data: { status: 'declined' },
  });

  // Its pipeline card goes to Lost too, so the two never disagree.
  const link = await database.quoteDealLink
    .findUnique({ where: { quoteRequestId }, select: { dealId: true } })
    .catch(() => null);
  if (link) {
    const moved = await database.deal.updateMany({
      where: {
        id: link.dealId,
        status: { notIn: ['completed', 'rejected', 'withdrawn'] },
      },
      data: { status: 'rejected', stageEnteredAt: new Date() },
    });
    if (moved.count > 0) {
      await database.dealActivity.create({
        data: {
          dealId: link.dealId,
          action: 'status_change',
          detail: 'Quote declined, card moved to Lost',
          userId,
        },
      });
    }
    revalidatePath('/pipeline');
  }

  await recordDealUpdate({
    quoteRequestId,
    kind: 'offer_declined',
    title: 'Offer not progressing',
    detail:
      'After review we have decided not to proceed. We will follow up by email with the reason. No fees, no obligation.',
    notifiedBy: userId,
  });

  revalidatePath('/quotes');
  revalidatePath(`/quotes/${quoteRequestId}`);
}

/**
 * An accepted quote is a vendor who said YES. Moves the enquiry's pipeline
 * card on, carrying the offer numbers (or makes the card, for an enquiry
 * from before every enquiry got one), marks the quote converted_to_deal,
 * and returns the deal for redirect.
 */
export async function convertQuoteToDeal(quoteRequestId: string) {
  const userId = await requireUser();

  const quote = await database.quoteRequest.findUnique({
    where: { id: quoteRequestId },
    include: { offer: true },
  });
  if (!quote) throw new Say('That enquiry is gone.');
  if (quote.status === 'converted_to_deal') {
    throw new Say('That enquiry is already in the pipeline.');
  }
  if (quote.status !== 'accepted') {
    throw new Say('They need to say yes first.');
  }

  const emvPence = quote.offer
    ? Math.round(
        (quote.offer.estimatedMarketValueMinPence +
          quote.offer.estimatedMarketValueMaxPence) /
          2
      )
    : null;

  // One pipeline: the enquiry normally has its card already (made when it
  // arrived). Saying yes moves that card on; it never makes a second one.
  const link = await database.quoteDealLink
    .findUnique({ where: { quoteRequestId }, select: { dealId: true } })
    .catch(() => null);

  let deal: { id: string };
  if (link) {
    const current = await database.deal.findUnique({
      where: { id: link.dealId },
      select: { status: true },
    });
    deal = await database.deal.update({
      where: { id: link.dealId },
      data: {
        ourOfferPence: quote.offer?.offerPence ?? undefined,
        estimatedMarketValuePence: emvPence ?? undefined,
        // Vendor accepted this number: at least contacted, never moved back.
        ...(current?.status === 'new_lead'
          ? { status: 'contacted' as const, stageEnteredAt: new Date() }
          : {}),
      },
      select: { id: true },
    });
  } else {
    deal = await database.deal.create({
      data: {
        address: quote.address,
        postcode: quote.postcode,
        propertyType: quote.propertyType ?? 'unknown',
        bedrooms: quote.bedrooms,
        sellerType:
          SELLER_SITUATION_TO_TYPE[quote.sellerSituation ?? ''] ?? 'standard',
        source: sourceForQuote(quote),
        // Vendor accepted this number — the deal starts contacted, not cold.
        status: 'contacted',
        askingPricePence: quote.askingPricePence,
        ourOfferPence: quote.offer?.offerPence ?? null,
        estimatedMarketValuePence: emvPence,
        sellerName: quote.contactName,
        sellerEmail: quote.contactEmail,
        sellerPhone: quote.contactPhone,
        notes: quote.notes,
      },
      select: { id: true },
    });
    await database.quoteDealLink
      .create({ data: { quoteRequestId, dealId: deal.id, how: 'accepted' } })
      .catch((err) => {
        console.warn('[quotes] link to pipeline card failed', err);
      });
  }

  await database.quoteRequest.update({
    where: { id: quoteRequestId },
    data: { status: 'converted_to_deal' },
  });

  await database.dealActivity.create({
    data: {
      dealId: deal.id,
      action: link ? 'quote_accepted' : 'deal_created',
      detail: `Seller accepted the instant-offer quote instant-offer quote (${quote.contactName}, offer ${
        quote.offer
          ? `£${Math.round(quote.offer.offerPence / 100).toLocaleString('en-GB')}`
          : 'n/a'
      })`,
      userId,
    },
  });

  revalidatePath('/pipeline');
  revalidatePath('/quotes');
  revalidatePath(`/quotes/${quoteRequestId}`);
  revalidatePath('/');

  return deal;
}

export async function postNote(
  quoteRequestId: string,
  text: string
): Promise<void> {
  const userId = await requireUser();
  if (!text.trim()) throw new Say('Write a note first.');

  await recordDealUpdate({
    quoteRequestId,
    kind: 'note',
    title: 'Update from the Kept team',
    detail: text.trim(),
    notifiedBy: userId,
  });

  revalidatePath(`/quotes/${quoteRequestId}`);
}
