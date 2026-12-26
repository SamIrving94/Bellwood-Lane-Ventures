'use server';

import { loadBackOn } from '@/lib/away';
import { TOLD } from '@/lib/enquiry-words';
import { Say } from '@/lib/say';
import { applyOutcome } from '@/lib/seller-outcome';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import type { DealStatus } from '@repo/database/generated/client';
import { ensureDealForQuote } from '@repo/database/pipeline';
import { SIGNED_OFFER_NOTIFIER, recordDealUpdate } from '@repo/deal-updates';
import { log } from '@repo/observability/log';
import { sendSignedOffer } from '@repo/quote-ops';
import { revalidatePath } from 'next/cache';
import { updateDealStatus } from '../deals/update-status';

/**
 * What a person tells somebody through their tracking page. Each one is also
 * emailed to whoever sent the form, to the agent who sent them to us, and to
 * us. The page says so and asks first, because an email cannot be undone.
 */

/** Our side is written down first, and the email goes last. */
const refresh = () => revalidatePath('/', 'layout');

const enquiry = async (id: string) => {
  const quote = await database.quoteRequest.findUnique({
    where: { id },
    include: { offer: true },
  });
  if (!quote) {
    throw new Say('That enquiry is gone.');
  }
  return quote;
};

export type Told = {
  /** False when it is on their page, and the email did not go. */
  emailed: boolean;
};

async function tell(
  quote: { id: string; contactEmail: string },
  update: Pick<
    Parameters<typeof recordDealUpdate>[0],
    'kind' | 'title' | 'detail'
  >,
  userId: string
): Promise<Told> {
  const { notifiedTo } = await recordDealUpdate({
    quoteRequestId: quote.id,
    ...update,
    notifiedBy: userId,
  });
  const them = quote.contactEmail.trim().toLowerCase();
  return { emailed: notifiedTo.some((to) => to.toLowerCase() === them) };
}

/** An update in our own words. */
export async function postNote(
  quoteRequestId: string,
  text: string
): Promise<Told> {
  const { userId } = await requireFounder();
  const words = text.trim();
  if (!words) {
    throw new Say('Write something first.');
  }
  const quote = await enquiry(quoteRequestId);
  const told = await tell(
    quote,
    { kind: 'note', title: 'Update from the Kept team', detail: words },
    userId
  );
  refresh();
  return told;
}

/** Until an offer goes out, the figure on a card is only our estimate. */
const BEFORE_OFFER: DealStatus[] = ['new_lead', 'contacted', 'valuation'];
/** A card further on than this stays where it is. */
const BEFORE_AGREED: DealStatus[] = [...BEFORE_OFFER, 'offer_made'];

/** The figure a person approved and sent. Our own estimate is not an offer. */
async function sentOfferPence(quoteRequestId: string): Promise<number | null> {
  const sent = await database.dealUpdate.findFirst({
    where: {
      quoteRequestId,
      kind: 'offer_sent',
      notifiedBy: SIGNED_OFFER_NOTIFIER,
    },
    orderBy: { createdAt: 'desc' },
    select: { metadata: true },
  });
  const pence = (sent?.metadata as { offerPence?: unknown } | null)?.offerPence;
  return typeof pence === 'number' ? pence : null;
}

/**
 * They said yes to our offer. One pipeline: it moves the card they already
 * have to Agreed, and never makes a second one.
 */
export async function sellerSaidYes(
  quoteRequestId: string
): Promise<Told & { dealId: string }> {
  const { userId } = await requireFounder();
  const quote = await enquiry(quoteRequestId);
  if (quote.status === 'converted_to_deal') {
    throw new Say('They have been told already.');
  }

  const { dealId } = await ensureDealForQuote(database, quoteRequestId);
  const deal =
    dealId &&
    (await database.deal.findUnique({
      where: { id: dealId },
      select: { status: true },
    }));
  if (!(dealId && deal)) {
    throw new Say('They have no card in the pipeline yet. Try again soon.');
  }

  if (BEFORE_AGREED.includes(deal.status)) {
    await updateDealStatus(dealId, 'under_offer');
  }
  const offerPence = BEFORE_OFFER.includes(deal.status)
    ? await sentOfferPence(quoteRequestId)
    : null;
  await database.$transaction([
    database.quoteRequest.update({
      where: { id: quoteRequestId },
      data: { status: 'converted_to_deal' },
    }),
    ...(quote.offer
      ? [
          database.quoteOffer.update({
            where: { id: quote.offer.id },
            data: { acceptedAt: quote.offer.acceptedAt ?? new Date() },
          }),
        ]
      : []),
    ...(offerPence
      ? [
          database.deal.update({
            where: { id: dealId },
            data: { ourOfferPence: offerPence },
          }),
        ]
      : []),
    database.dealActivity.create({
      data: {
        dealId,
        action: 'quote_accepted',
        detail: 'Seller accepted our offer',
        userId,
      },
    }),
  ]);

  const told = await tell(quote, TOLD.yes, userId);
  refresh();
  return { ...told, dealId };
}

/** We are not buying it. Their card closes too, so the two never disagree. */
export async function notGoingAhead(quoteRequestId: string): Promise<Told> {
  const { userId } = await requireFounder();
  const quote = await enquiry(quoteRequestId);
  if (quote.status === 'declined') {
    throw new Say('They have been told already.');
  }

  const link = await database.quoteDealLink.findUnique({
    where: { quoteRequestId },
    select: { deal: { select: { id: true, status: true } } },
  });
  if (link?.deal.status === 'completed') {
    throw new Say('This sale is finished, so there is nothing to turn down.');
  }
  await database.quoteRequest.update({
    where: { id: quoteRequestId },
    data: { status: 'declined' },
  });
  if (link && !['rejected', 'withdrawn'].includes(link.deal.status)) {
    await applyOutcome(database, {
      dealId: link.deal.id,
      outcome: { kind: 'close', reason: 'Not suitable', called: false },
      userId,
    });
  }

  const told = await tell(quote, TOLD.no, userId);
  refresh();
  return told;
}

/**
 * The card of somebody whose signed offer has just gone goes to Offer sent,
 * with the figure on the letter and a day to ask about it. The email cannot
 * be taken back, so a card that will not move is said and never thrown.
 */
async function markOfferSent(quoteId: string, userId: string) {
  try {
    const { dealId } = await ensureDealForQuote(database, quoteId);
    if (!dealId) {
      return false;
    }
    await applyOutcome(database, {
      dealId,
      outcome: {
        kind: 'offer_sent',
        at: null,
        pence: await sentOfferPence(quoteId),
        called: false,
      },
      userId,
      backOn: await loadBackOn(),
    });
    return true;
  } catch (err) {
    log.error('signed offer sent, card not moved', { quoteId, err });
    return false;
  }
}

/**
 * Sends the signed offer the app prepared for an agent. The `quote-ops` job
 * made the document and left its address on the to-do.
 */
export async function approveAndSendOffer(
  quoteId: string,
  todoId: string
): Promise<{ moved: boolean }> {
  const { userId } = await requireFounder();
  const todo = await database.founderAction.findUnique({
    where: { id: todoId },
    select: { metadata: true, status: true },
  });
  const url = (todo?.metadata as { signedOfferUrl?: unknown } | null)
    ?.signedOfferUrl;
  if (typeof url !== 'string') {
    throw new Say('The offer letter is missing, so nothing was sent.');
  }
  if (todo?.status === 'completed') {
    throw new Say('It has been sent already.');
  }

  const result = await sendSignedOffer({
    quoteId,
    signedOfferUrl: url,
    founderActionId: todoId,
  });
  if (!result.sent) {
    log.error('signed offer not sent', { quoteId, reason: result.reason });
    throw new Say(
      result.reason === 'error'
        ? 'It was not sent. Try again in a minute.'
        : 'Sending email is not set up, so it was not sent.'
    );
  }
  const moved = await markOfferSent(quoteId, userId);
  refresh();
  return { moved };
}
