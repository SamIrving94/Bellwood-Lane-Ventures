import { createHmac, timingSafeEqual } from 'node:crypto';
import { bookingLinkFor } from './booking';
import { keys } from './keys';

/**
 * Build a Calendly booking URL for a given lead/deal.
 *
 * `base` is the booking page saved in Settings → Booking when there is one;
 * otherwise the CALENDLY_EVENT_URL env var if set, else null. `utm_content` carries
 * our internal id so we can match it back when the `invitee.created`
 * webhook arrives.
 */
export const getBookingLink = (
  leadId: string,
  base?: string | null
): string | null => {
  const page = base || keys().CALENDLY_EVENT_URL;
  // No booking page set: no link, rather than a guess at someone's calendar.
  return page ? bookingLinkFor(page, { refId: leadId }) : null;
};

/**
 * Verify a Calendly webhook signature.
 *
 * Calendly sends a `Calendly-Webhook-Signature` header shaped like:
 *   `t=<timestamp>,v1=<hex hmac>`
 *
 * The signed payload is `<timestamp>.<raw body>` using the webhook
 * signing key as the HMAC-SHA256 secret.
 *
 * Returns `true` if the signature is valid, `false` otherwise.
 * Gracefully returns `false` on malformed input rather than throwing.
 */
export const verifyWebhookSignature = (
  payload: string,
  signature: string | null | undefined,
  secret: string | null | undefined,
): boolean => {
  if (!signature || !secret || !payload) return false;

  // Parse "t=...,v1=..."
  const parts = signature.split(',').reduce<Record<string, string>>(
    (acc, part) => {
      const [k, v] = part.split('=');
      if (k && v) acc[k.trim()] = v.trim();
      return acc;
    },
    {},
  );

  const timestamp = parts.t;
  const providedSig = parts.v1;
  if (!timestamp || !providedSig) return false;

  const signedPayload = `${timestamp}.${payload}`;
  const expected = createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex');

  // Constant-time compare
  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(providedSig, 'hex');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
};

/** Shape of the `invitee.created` / `invitee.canceled` webhook payload we care about. */
export type CalendlyInviteeEvent = {
  event: 'invitee.created' | 'invitee.canceled' | string;
  payload: {
    event?: {
      start_time?: string;
      end_time?: string;
      uri?: string;
    };
    scheduled_event?: {
      start_time?: string;
      end_time?: string;
      uri?: string;
    };
    tracking?: {
      utm_source?: string | null;
      utm_content?: string | null;
      utm_medium?: string | null;
      utm_campaign?: string | null;
    };
    /** The invitee's own URI: unique per booking, so used to dedupe retries. */
    uri?: string;
    /** On `invitee.canceled`: true when it was moved, not called off. */
    rescheduled?: boolean;
    name?: string;
    email?: string;
    cancel_url?: string;
    reschedule_url?: string;
  };
};

/** Extract our internal lead/deal id from the webhook tracking params. */
export const extractLeadId = (event: CalendlyInviteeEvent): string | null => {
  return event.payload?.tracking?.utm_content ?? null;
};

/** Extract scheduled start time from either shape Calendly may send. */
export const extractEventStart = (
  event: CalendlyInviteeEvent,
): Date | null => {
  const raw =
    event.payload?.scheduled_event?.start_time ??
    event.payload?.event?.start_time ??
    null;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
};
