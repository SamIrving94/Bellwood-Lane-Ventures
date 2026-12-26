import { database } from '@repo/database';
import { getSmsSettings } from '@repo/sms';
import { isRealDay } from '@repo/sms/rules';
import { cache } from 'react';
import type { BackOn } from './days-off';

/**
 * The day we are back, or were, from "We are away" in Settings → Messages.
 * The texts to sellers say that day: so no step the app books comes before
 * it, and nobody who wrote while we were away was promised an answer sooner.
 * Not known is the same as not away.
 */
export const loadBackOn = cache(async (): Promise<BackOn> => {
  const settings = await getSmsSettings(database).catch(() => null);
  return settings?.holidayOn && isRealDay(settings.holidayBackOn)
    ? settings.holidayBackOn
    : null;
});
