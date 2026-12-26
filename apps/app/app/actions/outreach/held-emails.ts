'use server';

import { Say } from '@/lib/say';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { sendEmail } from '@repo/email';
import { log } from '@repo/observability/log';
import { revalidatePath } from 'next/cache';

/**
 * Emails to sellers that the app has written and is holding. Nothing leaves
 * without a person pressing Send (a safety rail: CLAUDE.md, Conventions).
 */

const refresh = () => {
  revalidatePath('/outreach');
  revalidatePath('/actions');
  revalidatePath('/');
};

/** Held, or stuck half way by a send that never came back. */
const WAITING = ['held', 'approved'];

/** Two taps, or two people, must not send it twice. */
const SENDING_MS = 2 * 60 * 1000;

/** Sends it, with any words the person changed. */
export async function sendHeldEmail(id: string, words: string) {
  const { userId } = await requireFounder();
  const hold = await database.outreachHold.findUnique({ where: { id } });
  if (!hold || !WAITING.includes(hold.status)) {
    throw new Say('Somebody has dealt with that email already.');
  }
  if (!hold.recipientEmail) {
    throw new Say('We have no email address for them, so it was not sent.');
  }
  const { count } = await database.outreachHold.updateMany({
    where: {
      id,
      OR: [
        { status: 'held' },
        {
          status: 'approved',
          reviewedAt: { lt: new Date(Date.now() - SENDING_MS) },
        },
      ],
    },
    data: {
      status: 'approved',
      reviewedBy: userId,
      reviewedAt: new Date(),
      editedBody: words === hold.renderedBody ? null : words,
    },
  });
  if (count === 0) {
    throw new Say('That email is being sent already.');
  }

  const result = await sendEmail({
    to: hold.recipientEmail,
    subject: hold.renderedSubject,
    text: words,
  }).catch((err: unknown) => {
    log.error('held email not sent', {
      holdId: id,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  });
  if (!result || result.skipped) {
    // Back on the list: an email that did not go must not look as if it did.
    await database.outreachHold.update({
      where: { id },
      data: { status: 'held', reviewedAt: null, reviewedBy: null },
    });
    throw new Say(
      result?.skipped
        ? 'Sending email is not set up, so it was not sent.'
        : 'It was not sent. Try again in a minute.'
    );
  }

  await database.outreachHold.update({
    where: { id },
    data: { status: 'sent' },
  });
  // The campaign's own count. The recipient may have been deleted since.
  await database.outreachRecipient
    .updateMany({
      where: { id: hold.recipientId },
      data: { status: 'sent', lastSentAt: new Date() },
    })
    .catch(() => undefined);
  await database.agentEvent.create({
    data: {
      agent: 'marketer',
      eventType: 'outreach_hold_sent',
      summary: 'Email to a seller sent, after a person read it',
      count: 1,
      payload: {
        holdId: id,
        recipientId: hold.recipientId,
        messageId: result.messageId,
        reviewedBy: userId,
      },
    },
  });
  refresh();
}

/** Takes it off the list unsent, or puts it back. */
export async function setHeldEmail(id: string, to: 'held' | 'rejected') {
  const { userId } = await requireFounder();
  await database.outreachHold.updateMany({
    where: { id, status: { in: [...WAITING, 'rejected'] } },
    data:
      to === 'held'
        ? { status: 'held', reviewedBy: null, reviewedAt: null }
        : { status: 'rejected', reviewedBy: userId, reviewedAt: new Date() },
  });
  refresh();
}
