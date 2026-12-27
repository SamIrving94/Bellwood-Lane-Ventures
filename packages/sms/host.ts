import type { PrismaClient } from '@repo/database/generated/client';
import { CALL_SETTINGS_KEY, parseCallSettings } from './calls';
import { ukMobileE164 } from './phone';
import { type SendResult, sendViaTwilio, smsConfig } from './twilio';

/**
 * Texts to our OWN phone: the one of us who takes the calls (Settings → Text
 * number). A seller picks a time, that person is texted, and answers YES or
 * NO (Sam, 27 Dec 2026). None of this is a seller's conversation, so it is
 * never stored as one and never shows in the Inbox.
 */

type Db = Pick<PrismaClient, 'setting'>;

export async function ourMobile(db: Db): Promise<string | null> {
  const row = await db.setting.findUnique({
    where: { key: CALL_SETTINGS_KEY },
  });
  return parseCallSettings(row?.value).forwardTo;
}

export async function textUs(db: Db, body: string): Promise<SendResult> {
  const [to, config] = [await ourMobile(db), smsConfig()];
  if (!(to && config)) {
    return { ok: false, error: 'No mobile is set for calls.' };
  }
  return await sendViaTwilio(config, { to, body });
}

const YES = /^\W*(yes|y|yep|yeah|ok|okay|confirm|confirmed)\W*$/i;
const NO = /^\W*(no|n|nope|can'?t|cannot)\W*$/i;

/** Their answer to "is this call OK?", or null for anything else. */
export function yesOrNo(body: string): 'yes' | 'no' | null {
  const text = body.replaceAll('’', "'");
  if (YES.test(text)) {
    return 'yes';
  }
  return NO.test(text) ? 'no' : null;
}

/** Whether a text came from our own phone. */
export async function isFromUs(db: Db, from: string): Promise<boolean> {
  const ours = await ourMobile(db);
  return ours !== null && ukMobileE164(from) === ours;
}
