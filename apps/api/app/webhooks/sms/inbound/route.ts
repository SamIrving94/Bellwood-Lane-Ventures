import { getSellerBookingLink } from '@repo/calendly/settings';
import { database } from '@repo/database';
import { log } from '@repo/observability/log';
import { notifyDeal, pushToFounders, unknownTextAlert } from '@repo/push';
import { handleInbound } from '@repo/sms';
import { after } from 'next/server';
import { sendSmsAlert } from '../../../cron/_lib/sms-alert';
import { emptyTwiml, readTwilioPost } from '../_lib';

/**
 * A seller's text to the Kept number. Twilio posts it here (set as the
 * number's "A message comes in" webhook, docs/SMS.md).
 *
 * Signed or refused. Answered at once with empty TwiML so Twilio does not
 * retry; the assistant's reply and the founders' alert run after that.
 * Founders chose replies that send by themselves (20 Dec 2026); every rule
 * a reply must pass lives in @repo/sms (rules.ts).
 */

export const maxDuration = 60;

export const POST = async (request: Request): Promise<Response> => {
  const params = await readTwilioPost(request, '/webhooks/sms/inbound');
  if (!params) {
    log.warn('SMS inbound: unsigned or not set up, refused');
    return new Response('Forbidden', { status: 403 });
  }
  const from = params.From ?? '';
  const body = params.Body ?? '';
  const providerId = params.MessageSid ?? params.SmsSid ?? null;
  if (!from) {
    return emptyTwiml();
  }

  after(async () => {
    try {
      const outcome = await handleInbound(
        database,
        { from, body, providerId },
        {
          bookingLink: (refId, name) => getSellerBookingLink({ refId, name }),
        }
      );
      // A phone alert for every new text (never throws). One from a number on
      // no card may well be a seller's other phone, so it buzzes too.
      if (outcome.dealId && !outcome.duplicate) {
        await notifyDeal('seller_text', outcome.dealId);
      } else if (!outcome.duplicate && outcome.alert?.kind !== 'opted_out') {
        await pushToFounders(unknownTextAlert(outcome.threadId));
      }
      await sendSmsAlert(outcome).catch((err) =>
        log.warn('SMS inbound: alert failed', { err: String(err) })
      );
    } catch (err) {
      // Ids only: never a number or a message in the logs.
      log.error('SMS inbound: handling failed', {
        providerId,
        err: String(err),
      });
    }
  });
  return emptyTwiml();
};
