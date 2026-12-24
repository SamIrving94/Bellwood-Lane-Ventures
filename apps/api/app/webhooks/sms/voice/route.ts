import { database } from '@repo/database';
import { SELLER_RANG } from '@repo/database/pipeline';
import { log } from '@repo/observability/log';
import {
  CALL_SETTINGS_KEY,
  callTwiml,
  inSendingHours,
  parseCallSettings,
  phoneKey,
} from '@repo/sms';
import { readTwilioPost } from '../_lib';

/**
 * A call to the Kept text number. Twilio posts here (the number's "A call
 * comes in" webhook, set from Settings → Text number) and we answer with
 * TwiML: put the call through to the founder set there (founders, 20 Dec
 * 2026: calls go to Ant, who sets the number in the app), else a short
 * "please text us" message. A call from a seller with a card is noted on
 * that card. Ids only in logs: never a phone number.
 */

const twiml = (body: string) =>
  new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'text/xml' },
  });

export const POST = async (request: Request): Promise<Response> => {
  const params = await readTwilioPost(request, '/webhooks/sms/voice');
  if (!params) {
    log.warn('SMS voice: unsigned or not set up, refused');
    return new Response('Forbidden', { status: 403 });
  }
  const row = await database.setting
    .findUnique({ where: { key: CALL_SETTINGS_KEY } })
    .catch(() => null);
  const settings = parseCallSettings(row?.value);
  const from = params.From ?? null;

  // Note the call on the seller's card, when exactly one thread is theirs.
  const key = phoneKey(from);
  if (key) {
    try {
      const threads = await database.smsThread.findMany({
        where: { phone: { endsWith: key } },
        select: { dealId: true },
        take: 2,
      });
      const thread = threads.length === 1 ? threads[0] : null;
      if (thread?.dealId) {
        await database.dealActivity.create({
          data: {
            dealId: thread.dealId,
            action: 'contact',
            detail: settings.forwardTo
              ? `${SELLER_RANG} the text number, put through to ${settings.forwardName ?? 'a founder'}`
              : `${SELLER_RANG} the text number (no one set to take calls)`,
          },
        });
      }
    } catch (err) {
      log.warn('SMS voice: could not note the call', {
        callSid: params.CallSid,
        err: String(err),
      });
    }
  }

  return twiml(callTwiml(settings, { from, inHours: inSendingHours() }));
};
