import { database } from '@repo/database';
import { sendEmail } from '@repo/email';
import type { InboundOutcome } from '@repo/sms';
import { alertRecipients } from './new-lead-alert';

/**
 * "A seller texted back": a short email to the founders so the phone buzzes.
 * Like the new-lead alert, first name and postcode only and a link to the
 * conversation. The text itself stays in the dashboard, behind sign-in.
 */
export async function sendSmsAlert(outcome: InboundOutcome): Promise<void> {
  if (!outcome.alert) {
    return;
  }
  const deal = outcome.dealId
    ? await database.deal
        .findUnique({
          where: { id: outcome.dealId },
          select: { sellerName: true, postcode: true },
        })
        .catch(() => null)
    : null;
  const first = deal?.sellerName?.trim().split(/\s+/)[0] || 'A seller';
  const where = deal?.postcode?.trim() ? ` in ${deal.postcode.trim()}` : '';
  const origin = (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '');
  const path = outcome.dealId
    ? `/inbox/seller/${outcome.dealId}`
    : `/inbox/number/${outcome.threadId}`;
  const link = origin ? `${origin}${path}` : path;

  const lines: Record<
    NonNullable<InboundOutcome['alert']>['kind'],
    [string, string]
  > = {
    replied: [`${first}${where} texted back`, 'Read it and reply here:'],
    handover: [
      `${first}${where} needs you`,
      `The text assistant stepped back (${outcome.alert.kind === 'handover' ? outcome.alert.reason : ''}). Reply here:`,
    ],
    ready_to_call: [
      `${first}${where} is ready for a call`,
      'They gave the address. The assistant asked when suits for a call, and has stopped. Over to you:',
    ],
    opted_out: [
      `${first}${where} said STOP`,
      'No more texts will go to them. What they said:',
    ],
  };
  const [subject, intro] = lines[outcome.alert.kind];
  const text = [
    intro,
    link,
    outcome.dealId
      ? ''
      : 'We do not know this number. Open the link and say whose it is.',
  ]
    .filter((l) => l !== '')
    .join('\n\n');
  await Promise.allSettled(
    alertRecipients().map((to) => sendEmail({ to, subject, text }))
  );
}
