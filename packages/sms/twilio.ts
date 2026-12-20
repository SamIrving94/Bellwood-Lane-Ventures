import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Twilio, behind three small functions so another provider can replace it
 * without touching the app: send a text, check a webhook really came from
 * Twilio, and say whether it is set up. Plain fetch, no SDK.
 */

export type SmsConfig = {
  accountSid: string;
  authToken: string;
  from: string;
};

export function smsConfig(
  env: Record<string, string | undefined> = process.env
): SmsConfig | null {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = env.TWILIO_AUTH_TOKEN?.trim();
  const from = env.TWILIO_FROM_NUMBER?.trim();
  if (!(accountSid?.startsWith('AC') && authToken && from)) {
    return null;
  }
  return { accountSid, authToken, from };
}

export const smsConfigured = (): boolean => smsConfig() !== null;

export type SendResult =
  | { ok: true; providerId: string; status: string }
  | { ok: false; error: string };

export async function sendViaTwilio(
  config: SmsConfig,
  input: { to: string; body: string; statusCallback?: string },
  fetchImpl: typeof fetch = fetch
): Promise<SendResult> {
  const form = new URLSearchParams({
    To: input.to,
    From: config.from,
    Body: input.body,
  });
  if (input.statusCallback) {
    form.set('StatusCallback', input.statusCallback);
  }
  try {
    const res = await fetchImpl(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: AbortSignal.timeout(15_000),
      }
    );
    const json = (await res.json().catch(() => ({}))) as {
      sid?: string;
      status?: string;
      message?: string;
      code?: number;
    };
    if (!(res.ok && json.sid)) {
      return {
        ok: false,
        error: `Twilio ${res.status}${json.code ? ` (${json.code})` : ''}: ${json.message ?? 'no message'}`,
      };
    }
    return { ok: true, providerId: json.sid, status: json.status ?? 'queued' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Twilio signs each webhook: HMAC-SHA1 of the full URL followed by every
 * POST field, sorted by name, name then value, keyed by the auth token,
 * base64. https://www.twilio.com/docs/usage/webhooks/webhooks-security
 */
export function twilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>
): string {
  const data =
    url +
    Object.keys(params)
      .sort()
      .map((k) => k + params[k])
      .join('');
  return createHmac('sha1', authToken).update(data, 'utf8').digest('base64');
}

export function verifyTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>,
  signature: string | null
): boolean {
  if (!signature) {
    return false;
  }
  const expected = Buffer.from(twilioSignature(authToken, url, params));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
