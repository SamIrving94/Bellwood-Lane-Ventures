import { sendEmail } from '@repo/email';

/**
 * "New lead, call now" — a short email to the founder so the phone buzzes
 * the moment a Meta lead lands (the Action Centre card is only seen once
 * someone opens the dashboard). Speed to lead is the point: the 24-hour
 * promise is the floor, the first hour is where the odds are.
 *
 * Deliberately thin: first name and postcode only, and a link to the
 * pipeline card. The phone number and answers stay in the dashboard, behind
 * sign-in, not in an inbox notification.
 *
 * Goes to the founder only, never to a seller. Resend skips gracefully when
 * it has no token.
 */
export async function sendNewLeadAlert(input: {
  firstName: string;
  postcode: string;
  hasPhone: boolean;
  /** App path, e.g. /deals/abc. */
  url: string;
}): Promise<void> {
  const to = process.env.BELLWOODS_FOUNDER_EMAIL || 'sam@wearekept.co.uk';
  const origin = (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '');
  const link = origin ? `${origin}${input.url}` : input.url;
  const where = input.postcode ? ` in ${input.postcode}` : '';

  await sendEmail({
    to,
    subject: `New lead: ${input.firstName}${where}. Call now`,
    text: [
      `${input.firstName}${where} just filled in the Meta form.`,
      '',
      input.hasPhone
        ? 'They left a phone number. Call or WhatsApp from the card:'
        : 'No phone number. Email from the card:',
      link,
      '',
      'Nothing has been sent to them yet.',
    ].join('\n'),
  });
}
