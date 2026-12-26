'use server';

import { loadBackOn } from '@/lib/away';
import { applyOutcome } from '@/lib/seller-outcome';
import { loadSellerThread, readAppEmails, replyIds } from '@/lib/seller-thread';
import { textTrouble } from '@/lib/text-trouble';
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
  via: 'text' | 'email' | 'note';
  body: string;
  /** Only for a first email. A reply keeps the subject it has. */
  subject: string | null;
  /** "Try again": the first go may have arrived without telling us so. */
  again: boolean;
};

export type SendResult = { ok: true } | { ok: false; error: string };

const EMAIL_MAX = 20_000;
const NOTE_MAX = 2000;

const sendSchema = z.object({
  via: z.enum(['text', 'email', 'note']),
  body: z.string().trim().min(1).max(EMAIL_MAX),
  subject: z.string().trim().max(200).nullable(),
  again: z.boolean(),
});

const WRITE_FIRST: SendResult = { ok: false, error: 'Write a message first.' };
const NO_CARD: SendResult = {
  ok: false,
  error: 'A note needs a card to go on.',
};
const SENT: SendResult = { ok: true };

const textFailed = (error: string): SendResult => ({
  ok: false,
  error: textTrouble(error) ?? 'The text did not go.',
});

const refresh = () => revalidatePath('/', 'layout');

/** How far back "Try again" looks for the first go. */
const LOOK_BACK_MS = 30 * 60 * 1000;

/**
 * Whether these very words already went to them. Asked only on a second go: a
 * phone that lost its signal cannot tell "never sent" from "sent, and the
 * answer got lost", and the seller must not get the same message twice.
 */
async function wentBefore(
  via: 'text' | 'email',
  to: { threadId?: string | null; address?: string | null },
  body: string
): Promise<boolean> {
  const createdAt = { gt: new Date(Date.now() - LOOK_BACK_MS) };
  if (via === 'text') {
    return (
      to.threadId != null &&
      (await database.smsMessage.count({
        where: {
          threadId: to.threadId,
          direction: 'outbound',
          author: 'person',
          body: { startsWith: body },
          status: { notIn: ['failed', 'undelivered', 'blocked'] },
          createdAt,
        },
      })) > 0
    );
  }
  return (
    to.address != null &&
    (await database.emailMessage.count({
      where: {
        counterparty: to.address,
        direction: 'outbound',
        textBody: { startsWith: body },
        createdAt,
      },
    })) > 0
  );
}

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
}): Promise<SendResult> {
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
    return sent.skipped ? { ok: false, error: `${sent.reason}.` } : SENT;
  } catch (err) {
    return { ok: false, error: why(err) };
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
  const { via, body, subject, again } = parsed.data;
  if (via === 'note') {
    return await keepNote(dealId, body, userId, again);
  }
  // Read again here, not taken from the screen: the number and the address
  // it goes to are the ones on the card now.
  const thread = await loadSellerThread(dealId, null);
  if (!thread) {
    return { ok: false, error: 'That seller is no longer in the app.' };
  }
  const to = {
    threadId: thread.text.threadId,
    address: bareAddress(thread.person.email),
  };
  if (again && (await wentBefore(via, to, body))) {
    refresh();
    return SENT;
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
      return textFailed(sent.error);
    }
  } else {
    if (!to.address) {
      return { ok: false, error: 'There is no email address on this card.' };
    }
    const sent = await email({
      to: to.address,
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
  await applyOutcome(database, {
    dealId,
    outcome: { kind: via === 'text' ? 'texted' : 'emailed' },
    userId,
    backOn: await loadBackOn(),
  }).catch((err) =>
    console.error('[send] sent, but the next step was not booked', {
      dealId,
      err,
    })
  );
  refresh();
  return SENT;
}

/**
 * A note for the two of us, on the seller's card and in their thread. It
 * contacts nobody and books nothing, so somebody waiting is still waiting.
 */
async function keepNote(
  dealId: string,
  body: string,
  userId: string,
  again: boolean
): Promise<SendResult> {
  if (body.length > NOTE_MAX) {
    return { ok: false, error: 'Keep a note under 2,000 letters.' };
  }
  const note = { dealId, action: 'note', detail: body, userId };
  const kept =
    again &&
    (await database.dealActivity.count({
      where: {
        ...note,
        createdAt: { gt: new Date(Date.now() - LOOK_BACK_MS) },
      },
    })) > 0;
  if (!kept) {
    await database.dealActivity.create({ data: note });
  }
  refresh();
  return SENT;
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
  const { via, body, again } = parsed.data;
  if (via === 'note') {
    return NO_CARD;
  }
  if (again && (await wentBefore('text', { threadId }, body))) {
    refresh();
    return SENT;
  }
  const sent = await sendFromPerson(database, { threadId, body, userId });
  refresh();
  return sent.ok ? SENT : textFailed(sent.error);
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
  const { via, body, again } = parsed.data;
  if (via === 'note') {
    return NO_CARD;
  }
  const emails = await readAppEmails(to);
  if (emails.length === 0) {
    return { ok: false, error: 'No conversation with this address yet.' };
  }
  if (again && (await wentBefore('email', { address: to }, body))) {
    refresh();
    return SENT;
  }
  const sent = await email({
    to,
    subject: replySubject(emails[0].subject),
    body,
    ids: replyIds(
      emails
        .filter((e) => e.direction === 'inbound')
        .map((e) => ({ messageId: e.messageId, at: e.createdAt }))
    ),
    userId,
  });
  if (sent.ok) {
    refresh();
  }
  return sent;
}
