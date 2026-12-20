import { notifyDeal } from '@repo/push';
import { env } from '@/env';
import {
  type CalendlyInviteeEvent,
  extractEventStart,
  extractLeadId,
  verifyWebhookSignature,
} from '@repo/calendly';
import { database } from '@repo/database';
import { moveNewCardToTalking } from '@repo/database/pipeline';
import { recordDealUpdate } from '@repo/deal-updates';
import { log } from '@repo/observability/log';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

/**
 * Calendly webhook handler.
 *
 * Flow:
 *   1. Verify signature (skipped gracefully if no signing key configured).
 *   2. Parse `invitee.created` / `invitee.canceled`.
 *   3. Resolve our internal id from `tracking.utm_content`. Booking links go
 *      out from three places, so it may be a QuoteRequest (an enquiry: the
 *      thank-you screen, the track page, the quote page), a Deal or a
 *      ScoutLead.
 *   4. Claim the event with a FounderAction keyed on the invitee's URI.
 *      Calendly retries on any slow or failed delivery; the unique dedupKey
 *      makes a replay a no-op instead of a second "Call booked" card.
 *   5. Update the record:
 *      - QuoteRequest: a `note` on the seller's own timeline (track page),
 *        marked `metadata.booking`, so the "Book a call" button there goes
 *        away. skipNotify: Calendly already emailed them a confirmation.
 *      - Deal: set `calendlyEventAt` (on created) and log DealActivity.
 */
export const POST = async (request: Request): Promise<Response> => {
  const raw = await request.text();

  const headerList = await headers();
  const signature = headerList.get('calendly-webhook-signature');
  const signingKey = env.CALENDLY_WEBHOOK_SIGNING_KEY;

  // In production an unsigned payload is refused outright. Skipping the check
  // when no key is configured meant anyone could POST a forged invitee.created
  // event and write DealActivity, move Deal.calendlyEventAt and raise
  // FounderActions with attacker-supplied text. Outside production the check
  // is still skipped so local dev and pre-provisioned environments work.
  if (signingKey) {
    if (!verifyWebhookSignature(raw, signature, signingKey)) {
      log.warn('Calendly webhook: bad signature', {
        hasSig: Boolean(signature),
      });
      return new Response('Invalid signature', { status: 401 });
    }
  } else if (process.env.NODE_ENV === 'production') {
    log.error(
      'Calendly webhook: CALENDLY_WEBHOOK_SIGNING_KEY not set in production, refusing payload'
    );
    return new Response('Webhook signing key not configured', { status: 503 });
  } else {
    log.warn(
      'Calendly webhook: CALENDLY_WEBHOOK_SIGNING_KEY not set, skipping signature check (non-production)'
    );
  }

  let event: CalendlyInviteeEvent;
  try {
    event = JSON.parse(raw) as CalendlyInviteeEvent;
  } catch (error) {
    log.error('Calendly webhook: invalid JSON', { error });
    return new Response('Invalid payload', { status: 400 });
  }

  const created = event.event === 'invitee.created';
  const cancelled = event.event === 'invitee.canceled';
  if (!created && !cancelled) {
    // Unhandled event type — ack so Calendly doesn't retry.
    log.info('Calendly: unhandled event type', { eventType: event.event });
    return NextResponse.json({ ok: true, event: 'ignored' });
  }

  // A reschedule arrives as a cancel of the old slot plus a new
  // invitee.created. Only the new booking is news; logging the cancel too
  // could mark a moved call as called off if it lands second.
  if (cancelled && event.payload?.rescheduled === true) {
    log.info('Calendly: reschedule cancel ignored (the new booking is logged)');
    return NextResponse.json({ ok: true, event: 'rescheduled' });
  }

  const leadId = extractLeadId(event);
  if (!leadId) {
    log.warn('Calendly webhook: no utm_content/leadId on event', {
      eventType: event.event,
    });
    // Return 200 so Calendly doesn't retry — it's not our booking.
    return NextResponse.json({ ok: true, matched: false });
  }

  const [quote, deal, scoutLead] = await Promise.all([
    database.quoteRequest.findUnique({
      where: { id: leadId },
      select: { id: true, address: true, postcode: true },
    }),
    database.deal.findUnique({ where: { id: leadId } }),
    database.scoutLead.findUnique({
      where: { id: leadId },
      select: { id: true },
    }),
  ]);

  if (!quote && !deal && !scoutLead) {
    log.warn(
      'Calendly webhook: id not found in QuoteRequest, Deal or ScoutLead',
      {
        leadId,
        eventType: event.event,
      }
    );
    return NextResponse.json({ ok: true, matched: false });
  }

  const source = quote ? 'quote_request' : deal ? 'deal' : 'scout_lead';
  const address = quote
    ? `${quote.address}, ${quote.postcode}`
    : (deal?.address ?? null);
  const inviteeName = event.payload?.name ?? 'invitee';
  const startTime = extractEventStart(event);
  const when = startTime ? formatUkTime(startTime) : null;
  const inviteeUri = event.payload?.uri ?? null;

  // Claim this delivery. A retry hits the unique dedupKey and stops here.
  const claimed = await claimEvent({
    dedupKey: inviteeUri
      ? `calendly:${inviteeUri}:${created ? 'created' : 'canceled'}`
      : null,
    data: {
      type: 'general',
      priority: created ? 'high' : 'medium',
      title: created
        ? `Call booked: ${address ?? `lead ${leadId}`}`
        : `Call cancelled: ${address ?? `lead ${leadId}`}`,
      description: created
        ? `${inviteeName} booked a call${when ? ` for ${when}` : ''}.${quote ? ` Quote: /quotes/${quote.id}` : ''}`
        : `${inviteeName} cancelled their call.${quote ? ` Quote: /quotes/${quote.id}` : ''}`,
      agent: 'liaison',
      dealId: deal?.id ?? undefined,
      metadata: {
        leadId,
        quoteRequestId: quote?.id ?? null,
        inviteeName,
        inviteeEmail: event.payload?.email ?? null,
        startTime: startTime?.toISOString() ?? null,
        rescheduleUrl: event.payload?.reschedule_url ?? null,
        cancelUrl: event.payload?.cancel_url ?? null,
        source,
      },
    },
  });
  if (!claimed) {
    log.info('Calendly: duplicate delivery ignored', { leadId, inviteeUri });
    return NextResponse.json({ ok: true, matched: true, duplicate: true });
  }

  if (quote) {
    // On the seller's own timeline. Failure is logged, never fatal: the
    // FounderAction above already tells the founder.
    await recordDealUpdate({
      quoteRequestId: quote.id,
      kind: 'note',
      title: created ? 'Call booked' : 'Call cancelled',
      detail: created
        ? when
          ? `${when}, UK time. Calendly has emailed you the details.`
          : 'Calendly has emailed you the details.'
        : 'You can book another time from this page whenever suits.',
      metadata: {
        booking: created ? 'booked' : 'cancelled',
        startTime: startTime?.toISOString() ?? null,
      },
      skipNotify: true,
      notifiedBy: 'calendly',
    }).catch((error) =>
      log.warn('Calendly: could not add timeline note', { leadId, error })
    );
  }

  if (deal) {
    if (created) {
      await database.deal.update({
        where: { id: deal.id },
        data: { calendlyEventAt: startTime ?? undefined },
      });
      // A booked call means we are talking: a New card moves on by itself.
      await moveNewCardToTalking(
        database,
        deal.id,
        'seller booked a call'
      ).catch((error) => log.warn('Calendly: stage move failed', { error }));
      await notifyDeal('call_booked', deal.id);
    }
    await database.dealActivity.create({
      data: {
        dealId: deal.id,
        action: created ? 'call_booked' : 'call_cancelled',
        detail: created
          ? startTime
            ? `${inviteeName} booked initial call for ${startTime.toISOString()}`
            : `${inviteeName} booked initial call`
          : `${inviteeName} cancelled the initial call`,
      },
    });
  }

  log.info(`Calendly: ${event.event} processed`, { leadId, source, startTime });
  return NextResponse.json({
    ok: true,
    matched: true,
    event: created ? 'created' : 'canceled',
  });
};

type FounderActionData = Parameters<
  typeof database.founderAction.create
>[0]['data'];

/** Create the FounderAction; false if this exact delivery was already seen. */
const claimEvent = async (input: {
  dedupKey: string | null;
  data: FounderActionData;
}): Promise<boolean> => {
  try {
    await database.founderAction.create({
      data: { ...input.data, dedupKey: input.dedupKey ?? undefined },
    });
    return true;
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return false;
    }
    throw error;
  }
};

/** "Tue 3 Dec, 10:30" in UK time, whatever zone the server runs in. */
const formatUkTime = (d: Date): string =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(d)
    .replace(' at ', ', ');
