import { database } from '@repo/database';
import { firstName } from '@repo/database/person-name';
import { emailFounders } from '@repo/email/founders';
import { type InboundOutcome, isStopRequest } from '@repo/sms';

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
  const first = firstName(deal?.sellerName) ?? 'A seller';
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
  await emailFounders({ subject, text });
}

/**
 * A text the app could not deal with, word for word. The other alerts leave
 * the words behind the sign-in; this one carries them, because with the
 * database down (24 Dec 2026) there is nothing behind it and Twilio does not
 * send a text twice.
 */
export async function sendSmsRescue(input: {
  from: string;
  body: string;
}): Promise<boolean> {
  return await emailFounders({
    subject: 'A text came in, and the app could not deal with it',
    text: [
      'It may not be in the Inbox, and they may not have had a reply.',
      '',
      `From: ${input.from}`,
      `They said: ${input.body}`,
      '',
      isStopRequest(input.body)
        ? 'They are asking us to stop. Please do not text them again.'
        : 'Please get back to them yourself.',
    ].join('\n'),
  });
}
