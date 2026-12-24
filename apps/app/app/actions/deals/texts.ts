'use server';

import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { setAssistantMode } from '@repo/sms';
import { revalidatePath } from 'next/cache';

/** Let the text assistant carry on with this seller, or stop it. */
export async function setTextAssistant(
  dealId: string,
  on: boolean
): Promise<void> {
  await requireFounder();
  await setAssistantMode(database, dealId, on);
  revalidatePath('/', 'layout');
}
