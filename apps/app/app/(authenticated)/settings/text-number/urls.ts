/**
 * Where Twilio should send texts and calls. bellwood-api's public address:
 * SMS_PUBLIC_BASE_URL when set, else the production address in docs/SMS.md.
 */
export const DEFAULT_API_BASE = 'https://bellwood-api.vercel.app';

export const apiBase = (): string =>
  (process.env.SMS_PUBLIC_BASE_URL || DEFAULT_API_BASE).replace(/\/$/, '');

export const webhookUrls = (base: string) => ({
  smsUrl: `${base}/webhooks/sms/inbound`,
  voiceUrl: `${base}/webhooks/sms/voice`,
});
