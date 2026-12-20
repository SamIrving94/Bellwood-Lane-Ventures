import { ukMobileE164 } from './phone';

/**
 * Calls to the Kept text number (founders, 20 Dec 2026: "pass the call to
 * Ant's number, he can configure that in the app"). A seller who rings the
 * number sellers text is put through to one founder's mobile, set in
 * Settings → Text number. With no number set, or outside the hours, the
 * caller hears a short message asking them to text instead: never Twilio's
 * demo, never silence.
 */

export const CALL_SETTINGS_KEY = 'sms.calls';

export type CallSettings = {
  /** The mobile calls go to, +447..., or null: nobody, say "please text". */
  forwardTo: string | null;
  /** Who that is, for the page ("Ant"). */
  forwardName: string | null;
  /** Only put calls through 8am to 9pm London time. */
  onlyInHours: boolean;
};

export const DEFAULT_CALL_SETTINGS: CallSettings = {
  forwardTo: null,
  forwardName: null,
  onlyInHours: false,
};

export function parseCallSettings(value: unknown): CallSettings {
  const v = (value ?? {}) as Partial<Record<keyof CallSettings, unknown>>;
  const to = typeof v.forwardTo === 'string' ? ukMobileE164(v.forwardTo) : null;
  const name =
    typeof v.forwardName === 'string' && v.forwardName.trim()
      ? v.forwardName.trim().slice(0, 40)
      : null;
  return {
    forwardTo: to,
    forwardName: to ? name : null,
    onlyInHours: v.onlyInHours === true,
  };
}

/** Said when nobody can take the call. Short, and points to a text. */
export const NO_ANSWER_MESSAGE =
  'Thanks for calling Kept. Sorry, we cannot take your call right now. Please send a text to this number and we will get back to you within 24 hours.';

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};
const XML_SPECIAL = /[&<>"']/g;
const xml = (s: string) => s.replace(XML_SPECIAL, (c) => XML_ESCAPES[c] ?? c);

const say = (text: string) =>
  `<Say voice="Polly.Amy" language="en-GB">${xml(text)}</Say>`;

/**
 * The TwiML for a call. Put through: the founder's phone shows the
 * seller's own number (Twilio allows the caller's number as caller ID on a
 * forwarded call), so they know who it is. No answer in 25 seconds: the
 * "please text" message, never the founder's voicemail greeting.
 */
export function callTwiml(
  settings: CallSettings,
  input: { from: string | null; inHours: boolean }
): string {
  const head = '<?xml version="1.0" encoding="UTF-8"?><Response>';
  const canForward =
    settings.forwardTo !== null && (input.inHours || !settings.onlyInHours);
  if (!canForward) {
    return `${head}${say(NO_ANSWER_MESSAGE)}</Response>`;
  }
  const callerId = input.from?.startsWith('+') ? input.from : null;
  const attrs = `timeout="25" answerOnBridge="true"${callerId ? ` callerId="${xml(callerId)}"` : ''}`;
  return `${head}<Dial ${attrs}><Number>${xml(settings.forwardTo as string)}</Number></Dial>${say(NO_ANSWER_MESSAGE)}</Response>`;
}
