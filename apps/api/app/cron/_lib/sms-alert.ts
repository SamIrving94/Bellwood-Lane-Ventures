import { database } from '@repo/database';
import { sendEmail } from '@repo/email';
import type { InboundOutcome } from '@repo/sms';
import { alertRecipients } from './new-lead-alert';

/**
 * "A seller texted back": a short email to the founders so the phone buzzes.
 * Like the new-lead alert, first name and postcode only and a link to the
 * card. The text itself stays in the dashboard, behind sign-in.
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
  const path = outcome.dealId ? `/deals/${outcome.dealId}` : '/pipeline';
  const link = origin ? `${origin}${path}` : path;

  const lines: Record<
    NonNullable<InboundOutcome['alert']>['kind'],
    [string, string]
  > = {
    replied: [`${first}${where} texted back`, 'Read and reply from the card:'],
    handover: [
      `${first}${where} needs you`,
      `The text assistant stepped back (${outcome.alert.kind === 'handover' ? outcome.alert.reason : ''}). Reply from the card:`,
    ],
    ready_to_call: [
      `${first}${where} is ready for a call`,
      'They gave the address. The assistant has stopped and sent the booking link if there is one. Over to you. The card:',
    ],
    opted_out: [
      `${first}${where} said STOP`,
      'No more texts will go to them. The card:',
    ],
  };
  const [subject, intro] = lines[outcome.alert.kind];
  const text = [
    intro,
    link,
    outcome.dealId
      ? ''
      : 'We could not match the number to one card, so it is not filed yet.',
  ]
    .filter((l) => l !== '')
    .join('\n\n');
  await Promise.allSettled(
    alertRecipients().map((to) => sendEmail({ to, subject, text }))
  );
}
