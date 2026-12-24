'use server';

import { plainError } from '@/lib/plain-error';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { fileNumber, hideNumber, sellerFromNumber } from '@repo/sms';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

/**
 * "Whose is this?", for a text from a number that is on no card. One of us
 * answers; the rules are in @repo/sms (unknown-number.ts).
 */

export type NumberResult =
  | { ok: true; dealId: string | null }
  | { ok: false; error: string };

const id = z.string().min(1).max(60);

async function run(
  threadId: string,
  save: () => Promise<string | null>
): Promise<NumberResult> {
  try {
    const dealId = await save();
    revalidatePath('/', 'layout');
    return { ok: true, dealId };
  } catch (err) {
    // The id only: never a phone number in the logs.
    console.error('[unknown-number] not saved', { threadId, err });
    return { ok: false, error: plainError(err) };
  }
}

/** It belongs to this seller. */
export async function putOnCard(
  threadId: string,
  dealId: string
): Promise<NumberResult> {
  const { userId } = await requireFounder();
  return run(threadId, async () => {
    await fileNumber(database, {
      threadId: id.parse(threadId),
      dealId: id.parse(dealId),
      userId,
    });
    return dealId;
  });
}

/** Somebody new: make their card. */
export async function putOnNewCard(
  threadId: string,
  name: string
): Promise<NumberResult> {
  const { userId } = await requireFounder();
  return run(threadId, () =>
    sellerFromNumber(database, {
      threadId: id.parse(threadId),
      name: z.string().trim().max(120).parse(name) || null,
      userId,
    })
  );
}

/** Not a seller. `hide: false` takes it back. */
export async function notASeller(
  threadId: string,
  hide = true
): Promise<NumberResult> {
  await requireFounder();
  return run(threadId, async () => {
    await hideNumber(database, {
      threadId: id.parse(threadId),
      hide: z.boolean().parse(hide),
    });
    return null;
  });
}
