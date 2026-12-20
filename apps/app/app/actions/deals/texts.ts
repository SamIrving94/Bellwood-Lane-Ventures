'use server';

import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { sendFromPerson, setAssistantMode } from '@repo/sms';
import { revalidatePath } from 'next/cache';

/**
 * Text a seller from their card. It goes from the Kept number, shows in the
 * chat on the card, and pauses the assistant for this seller (a person is
 * talking now). Nothing goes to a number that said STOP.
 */
export async function sendTextToSeller(
  dealId: string,
  body: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId } = await requireFounder();
  const result = await sendFromPerson(database, { dealId, body, userId });
  revalidatePath(`/deals/${dealId}`);
  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/** Let the assistant carry on with this seller, or pause it. */
export async function setTextAssistant(
  dealId: string,
  on: boolean
): Promise<void> {
  await requireFounder();
  await setAssistantMode(database, dealId, on);
  revalidatePath(`/deals/${dealId}`);
}
