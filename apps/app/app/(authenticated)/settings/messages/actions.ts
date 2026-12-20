'use server';

import {
  WHATSAPP_MESSAGE_KEY,
  WHATSAPP_MESSAGE_MAX,
} from '@/lib/pipeline-stages';
import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/** A price in a message: £, 250k, 250,000. */
const PRICE = /£|\d\s?k\b|\d{2,3},\d{3}/i;

export type SaveMessageResult = { ok: true } | { ok: false; error: string };

/**
 * Save the WhatsApp button's wording. Empty goes back to the default. No
 * prices, ever: this opens a chat with a seller before anyone has viewed
 * the home (the no-figure-before-viewing rule).
 */
export async function saveWhatsappMessage(
  text: string
): Promise<SaveMessageResult> {
  const userId = (await getFounderSession())?.userId;
  if (!userId) {
    return { ok: false, error: 'Please sign in again.' };
  }
  const clean = text.trim();
  if (!clean) {
    await database.setting.deleteMany({ where: { key: WHATSAPP_MESSAGE_KEY } });
    revalidatePath('/settings/messages');
    revalidatePath('/pipeline');
    return { ok: true };
  }
  if (clean.length > WHATSAPP_MESSAGE_MAX) {
    return {
      ok: false,
      error: `Keep it under ${WHATSAPP_MESSAGE_MAX} letters. It is a first hello.`,
    };
  }
  if (PRICE.test(clean)) {
    return {
      ok: false,
      error: 'Take the price out. We never give a figure before a viewing.',
    };
  }
  await database.setting.upsert({
    where: { key: WHATSAPP_MESSAGE_KEY },
    create: {
      key: WHATSAPP_MESSAGE_KEY,
      value: { text: clean },
      updatedBy: userId,
    },
    update: { value: { text: clean }, updatedBy: userId },
  });
  revalidatePath('/settings/messages');
  revalidatePath('/pipeline');
  return { ok: true };
}
