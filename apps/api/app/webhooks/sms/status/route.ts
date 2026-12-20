import { database } from '@repo/database';
import { log } from '@repo/observability/log';
import { recordStatus } from '@repo/sms';
import { emptyTwiml, readTwilioPost } from '../_lib';

/** Delivery updates for texts we sent (Twilio's StatusCallback). */
export const POST = async (request: Request): Promise<Response> => {
  const params = await readTwilioPost(request, '/webhooks/sms/status');
  if (!params) {
    return new Response('Forbidden', { status: 403 });
  }
  const providerId = params.MessageSid;
  const status = params.MessageStatus;
  if (providerId && status) {
    await recordStatus(database, {
      providerId,
      status,
      errorCode: params.ErrorCode ?? null,
    }).catch((err) =>
      log.warn('SMS status: not recorded', { providerId, err: String(err) })
    );
  }
  return emptyTwiml();
};
