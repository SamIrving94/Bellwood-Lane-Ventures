'use server';

import { applyOutcome } from '@/lib/seller-outcome';
import { loadSellerThread, readAppEmails, replyIds } from '@/lib/seller-thread';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { sendEmail } from '@repo/email';
import { bareAddress, replySubject } from '@repo/email/addresses';
import { sendFromPerson } from '@repo/sms';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

/**
 * A person's own words, sent from a conversation. Every send here is typed
 * and pressed by one of us, so the rule that vendor emails are never sent by
 * themselves holds: nothing in this file drafts or sends on its own.
 */

export type SendInput = {
  via: 'text' | 'email';
  body: string;
  /** Only for a first email. A reply keeps the subject it has. */
  subject: string | null;
};

export type SendResult =
  | { ok: true; said: string }
  | { ok: false; error: string };

const EMAIL_MAX = 20_000;

const sendSchema = z.object({
  via: z.enum(['text', 'email']),
  body: z.string().trim().min(1).max(EMAIL_MAX),
  subject: z.string().trim().max(200).nullable(),
});

const WRITE_FIRST: SendResult = { ok: false, error: 'Write a message first.' };

const refresh = () => revalidatePath('/', 'layout');

const why = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

/**
 * One email. The headers point at the emails they sent us, so it lands in
 * the conversation they already have instead of starting a new one.
 */
async function email(input: {
  to: string;
  subject: string;
  body: string;
  ids: string[];
  userId: string;
  dealId?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { ids } = input;
  try {
    const sent = await sendEmail({
      to: input.to,
      subject: input.subject,
      text: input.body,
      headers:
        ids.length > 0
          ? {
              'In-Reply-To': ids[ids.length - 1],
              References: ids.join(' '),
            }
          : undefined,
      sentBy: input.userId,
      links: input.dealId ? { dealId: input.dealId } : undefined,
    });
    return sent.skipped
      ? { ok: false, error: `Not sent: ${sent.reason}.` }
      : { ok: true };
  } catch (err) {
    return { ok: false, error: `Not sent: ${why(err)}` };
  }
}

/**
 * Text or email a seller from their thread. Sending is dealing with them:
 * they come off the list, and come back on their own if they do not answer.
 */
export async function sendToSeller(
  dealId: string,
  input: SendInput
): Promise<SendResult> {
  const { userId } = await requireFounder();
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) {
    return WRITE_FIRST;
  }
  const { via, body, subject } = parsed.data;
  // Read again here, not taken from the screen: the number and the address
  // it goes to are the ones on the card now.
  const thread = await loadSellerThread(dealId, { waiting: false });
  if (!thread) {
    return { ok: false, error: 'That card is gone.' };
  }

  if (via === 'text') {
    const sent = await sendFromPerson(database, {
      dealId,
      threadId: thread.text.threadId ?? undefined,
      body,
      userId,
    });
    if (!sent.ok) {
      refresh();
      return { ok: false, error: `Not sent. ${sent.error}` };
    }
  } else {
    const to = bareAddress(thread.person.email);
    if (!to) {
      return { ok: false, error: 'There is no email address on this card.' };
    }
    const sent = await email({
      to,
      subject: (thread.subject.first && subject) || thread.subject.text,
      body,
      ids: thread.replyIds,
      userId,
      dealId,
    });
    if (!sent.ok) {
      return sent;
    }
  }

  // It has gone. A card that cannot be updated must not look like a failed
  // send, or it would be sent twice.
  const said = await applyOutcome(database, {
    dealId,
    outcome: { kind: via === 'text' ? 'texted' : 'emailed' },
    userId,
  }).then(
    (r) => (r.said === 'Saved.' ? 'Sent.' : `Sent. ${r.said}`),
    (err) => {
      console.error('[send] sent, but the next step was not booked', {
        dealId,
        err,
      });
      return 'Sent.';
    }
  );
  refresh();
  return { ok: true, said };
}

/** Text back a number that is on no card: "Who is this, please?". */
export async function sendToNumber(
  threadId: string,
  input: SendInput
): Promise<SendResult> {
  const { userId } = await requireFounder();
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) {
    return WRITE_FIRST;
  }
  const sent = await sendFromPerson(database, {
    threadId,
    body: parsed.data.body,
    userId,
  });
  refresh();
  return sent.ok
    ? { ok: true, said: 'Sent.' }
    : { ok: false, error: `Not sent. ${sent.error}` };
}

/** Email somebody who is not a seller on a card: an agent, a solicitor. */
export async function sendToAddress(
  address: string,
  input: SendInput
): Promise<SendResult> {
  const { userId } = await requireFounder();
  const to = bareAddress(address);
  if (!to) {
    return { ok: false, error: 'That is not an email address.' };
  }
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) {
    return WRITE_FIRST;
  }
  const emails = await readAppEmails(to);
  if (emails.length === 0) {
    return { ok: false, error: 'No conversation with this address yet.' };
  }
  const sent = await email({
    to,
    subject: replySubject(emails[0].subject),
    body: parsed.data.body,
    ids: replyIds(
      emails
        .filter((e) => e.direction === 'inbound')
        .map((e) => ({ messageId: e.messageId, at: e.createdAt }))
    ),
    userId,
  });
  if (sent.ok) {
    refresh();
    return { ok: true, said: 'Sent.' };
  }
  return sent;
}
