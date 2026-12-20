import { env } from '@/env';
import { verifyTwilioSignature } from '@repo/sms';

/**
 * Read a Twilio webhook (a form POST) and check it really came from Twilio.
 * The signature covers the exact URL Twilio called, so behind a proxy set
 * SMS_PUBLIC_BASE_URL to bellwood-api's public address.
 */
export async function readTwilioPost(
  request: Request,
  path: string
): Promise<Record<string, string> | null> {
  const token = env.TWILIO_AUTH_TOKEN;
  if (!token) {
    return null;
  }
  const form = await request.formData();
  const params: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (typeof v === 'string') {
      params[k] = v;
    }
  }
  const url = env.SMS_PUBLIC_BASE_URL
    ? `${env.SMS_PUBLIC_BASE_URL.replace(/\/$/, '')}${path}`
    : request.url;
  return verifyTwilioSignature(
    token,
    url,
    params,
    request.headers.get('x-twilio-signature')
  )
    ? params
    : null;
}

/** An empty TwiML answer: we reply (if at all) with our own API call. */
export const emptyTwiml = () =>
  new Response('<?xml version="1.0" encoding="UTF-8"?><Response></Response>', {
    status: 200,
    headers: { 'Content-Type': 'text/xml' },
  });
