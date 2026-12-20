'use server';

import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import {
  CALL_SETTINGS_KEY,
  findTwilioNumber,
  pointTwilioNumber,
  sendViaTwilio,
  smsConfig,
  ukMobileE164,
} from '@repo/sms';
import { revalidatePath } from 'next/cache';
import { apiBase, webhookUrls } from './urls';

export type ActionResult =
  | { ok: true; note?: string }
  | { ok: false; error: string };

const PAGE = '/settings/text-number';

async function founderId(): Promise<string | null> {
  return (await getFounderSession())?.userId ?? null;
}

/**
 * Who takes calls to the text number. Empty clears it: callers then hear
 * "please text us". Only a UK mobile is accepted, so a typo can never send
 * a seller's call to a stranger.
 */
export async function saveCallSettings(input: {
  forwardTo: string;
  forwardName: string;
  onlyInHours: boolean;
}): Promise<ActionResult> {
  const userId = await founderId();
  if (!userId) {
    return { ok: false, error: 'Please sign in again.' };
  }
  const raw = input.forwardTo.trim();
  const to = raw ? ukMobileE164(raw) : null;
  if (raw && !to) {
    return {
      ok: false,
      error: 'That is not a UK mobile number. It should start 07 or +447.',
    };
  }
  const value = {
    forwardTo: to,
    forwardName: to ? input.forwardName.trim().slice(0, 40) || null : null,
    onlyInHours: input.onlyInHours,
  };
  await database.setting.upsert({
    where: { key: CALL_SETTINGS_KEY },
    create: { key: CALL_SETTINGS_KEY, value, updatedBy: userId },
    update: { value, updatedBy: userId },
  });
  revalidatePath(PAGE);
  return { ok: true };
}

/** Point the number's texts and calls at the app, in one tap. */
export async function connectNumber(): Promise<ActionResult> {
  if (!(await founderId())) {
    return { ok: false, error: 'Please sign in again.' };
  }
  const config = smsConfig();
  if (!config) {
    return { ok: false, error: 'The Twilio keys are not all set yet.' };
  }
  const found = await findTwilioNumber(config);
  if (!found.ok) {
    return { ok: false, error: found.error };
  }
  if (!found.number) {
    return {
      ok: false,
      error: `Twilio has no number ${config.from} on this account. Check TWILIO_FROM_NUMBER.`,
    };
  }
  const result = await pointTwilioNumber(
    config,
    found.number.sid,
    webhookUrls(apiBase())
  );
  if (!result.ok) {
    return { ok: false, error: result.error };
  }
  revalidatePath(PAGE);
  return { ok: true, note: 'Done. Texts and calls now come to the app.' };
}

/** A test text to a founder's own phone, to see it really sends. */
export async function sendTestText(to: string): Promise<ActionResult> {
  if (!(await founderId())) {
    return { ok: false, error: 'Please sign in again.' };
  }
  const config = smsConfig();
  if (!config) {
    return { ok: false, error: 'The Twilio keys are not all set yet.' };
  }
  const phone = ukMobileE164(to);
  if (!phone) {
    return { ok: false, error: 'Type your own UK mobile, starting 07.' };
  }
  const sent = await sendViaTwilio(config, {
    to: phone,
    body: 'Test from Kept: the text number works. You can ignore this.',
  });
  return sent.ok
    ? { ok: true, note: 'Sent. It should arrive in a few seconds.' }
    : { ok: false, error: sent.error };
}
