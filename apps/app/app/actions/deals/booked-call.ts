'use server';

import { requireFounder } from '@repo/auth/server';
import { answerCall } from '@repo/calendly/calls';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/**
 * One of us says yes or no to a time a seller picked. The seller is texted,
 * and the calendar put right, by /cron/calls within a minute.
 */
export async function answerBookedCall(
  dealId: string,
  at: string,
  answer: 'yes' | 'no'
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId } = await requireFounder();
  const done = await answerCall(
    database,
    dealId,
    answer === 'yes' ? 'yes' : 'no',
    { at, userId }
  );
  revalidatePath('/', 'layout');
  return done
    ? { ok: true }
    : {
        ok: false,
        error: 'That call has changed since. Look at the card again.',
      };
}
