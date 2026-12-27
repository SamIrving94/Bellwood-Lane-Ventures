'use server';

import {
  WHATSAPP_MESSAGE_KEY,
  WHATSAPP_MESSAGE_MAX,
} from '@/lib/pipeline-stages';
import { getFounderSession } from '@repo/auth/server';
import {
  DEFAULT_SMS_SETTINGS,
  type MessageKey,
  SMS_SETTINGS_KEY,
  type SmsSettings,
  checkTemplate,
  isRealDay,
  parseSmsSettings,
} from '@repo/sms/rules';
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

const MESSAGE_LABELS: Record<MessageKey, string> = {
  firstText: 'First text',
  firstTextB: 'First text, version B',
  firstTextHaveAddress: 'First text (address already given)',
  inheritedLine: 'Gentle line for an inherited home',
  nudge: 'Reminder, the next day',
  botAnswer: 'Answer to "is this a real person?"',
  closingWithLink: 'Booking text',
  closingNoLink: 'Booking text (no booking page)',
  offerTimes: 'Times to pick from',
  firstTextOfferTimes: 'First text, with times to pick from',
  held: 'We are holding a time',
  confirmed: 'The call is confirmed',
  cantMake: 'We can’t do that time',
  timeGone: 'That time has gone',
  stopConfirm: 'Reply to STOP',
  handover: 'Hand-over text',
  holidayText: 'Holiday text',
};

/** The texts about a call they pick for themselves. */
const CALL_TEXTS = [
  'offerTimes',
  'firstTextOfferTimes',
  'held',
  'confirmed',
  'cantMake',
  'timeGone',
] as const satisfies readonly MessageKey[];

type CallTexts = Pick<SmsSettings, (typeof CALL_TEXTS)[number]>;

/** Empty goes back to ours, as with the others. */
const callTexts = (input: SmsSettings) =>
  Object.fromEntries(
    CALL_TEXTS.map((k) => [k, input[k]?.trim() || DEFAULT_SMS_SETTINGS[k]])
  ) as CallTexts;

/**
 * Seller texts: the switches, every message we send, and the A/B test.
 * Each message is checked against the same rules as the assistant's own
 * texts (checkTemplate) before it is saved, so a rule cannot be broken by
 * editing a message.
 */
export async function saveSmsSettings(
  input: SmsSettings
): Promise<SaveMessageResult> {
  const userId = (await getFounderSession())?.userId;
  if (!userId) {
    return { ok: false, error: 'Please sign in again.' };
  }
  const value: SmsSettings = {
    autoFirstText: input.autoFirstText === true,
    assistantOn: input.assistantOn === true,
    firstText: input.firstText.trim() || DEFAULT_SMS_SETTINGS.firstText,
    firstTextHaveAddress:
      input.firstTextHaveAddress?.trim() ||
      DEFAULT_SMS_SETTINGS.firstTextHaveAddress,
    inheritedLine:
      input.inheritedLine?.trim() || DEFAULT_SMS_SETTINGS.inheritedLine,
    nudge: input.nudge?.trim() || DEFAULT_SMS_SETTINGS.nudge,
    botAnswer: input.botAnswer?.trim() || DEFAULT_SMS_SETTINGS.botAnswer,
    firstTextB: input.firstTextB?.trim() || null,
    abTestOn: input.abTestOn === true && Boolean(input.firstTextB?.trim()),
    closingWithLink:
      input.closingWithLink.trim() || DEFAULT_SMS_SETTINGS.closingWithLink,
    closingNoLink:
      input.closingNoLink.trim() || DEFAULT_SMS_SETTINGS.closingNoLink,
    ...callTexts(input),
    stopConfirm: input.stopConfirm.trim() || DEFAULT_SMS_SETTINGS.stopConfirm,
    handover: input.handover.trim() || DEFAULT_SMS_SETTINGS.handover,
    holidayOn: input.holidayOn === true,
    holidayBackOn: input.holidayBackOn,
    holidayText: input.holidayText?.trim() || DEFAULT_SMS_SETTINGS.holidayText,
  };
  if (!isRealDay(value.holidayBackOn)) {
    return { ok: false, error: 'Holiday text: pick the day you are back.' };
  }
  const keys: MessageKey[] = [
    'firstText',
    'firstTextB',
    'firstTextHaveAddress',
    'inheritedLine',
    'nudge',
    'botAnswer',
    'closingWithLink',
    'closingNoLink',
    ...CALL_TEXTS,
    'stopConfirm',
    'handover',
    'holidayText',
  ];
  for (const k of keys) {
    const t = value[k];
    if (typeof t !== 'string') {
      continue;
    }
    const check = checkTemplate(k, t);
    if (!check.ok) {
      return {
        ok: false,
        error: `${MESSAGE_LABELS[k]}: not saved, ${check.reason}.`,
      };
    }
  }
  await database.setting.upsert({
    where: { key: SMS_SETTINGS_KEY },
    create: { key: SMS_SETTINGS_KEY, value, updatedBy: userId },
    update: { value, updatedBy: userId },
  });
  revalidatePath('/settings/messages');
  return { ok: true };
}

/** End the A/B test: the winner becomes the first text, B is cleared. */
export async function pickFirstTextWinner(
  winner: 'A' | 'B'
): Promise<SaveMessageResult> {
  const userId = (await getFounderSession())?.userId;
  if (!userId) {
    return { ok: false, error: 'Please sign in again.' };
  }
  const row = await database.setting.findUnique({
    where: { key: SMS_SETTINGS_KEY },
  });
  const current = parseSmsSettings(row?.value);
  const value: SmsSettings = {
    ...current,
    firstText:
      winner === 'B' && current.firstTextB
        ? current.firstTextB
        : current.firstText,
    firstTextB: null,
    abTestOn: false,
  };
  await database.setting.upsert({
    where: { key: SMS_SETTINGS_KEY },
    create: { key: SMS_SETTINGS_KEY, value, updatedBy: userId },
    update: { value, updatedBy: userId },
  });
  revalidatePath('/settings/messages');
  return { ok: true };
}
