'use server';

import { getFounderSession } from '@repo/auth/server';
import {
  BOOKING_SETTING_KEY,
  type BookingSettings,
  normaliseBookingUrl,
  normaliseCalendarEmail,
  normaliseHostName,
} from '@repo/calendly/booking';
import {
  BOOKING_HOURS_KEY,
  type BookingHours,
  hoursProblem,
  parseBookingHours,
} from '@repo/calendly/slots';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

export type SaveBookingResult =
  | { ok: true; settings: BookingSettings | null }
  | { ok: false; error: string };

/** The hours sellers can pick a call from. Off takes the page down at once. */
export async function saveBookingHours(
  input: BookingHours
): Promise<{ ok: true } | { ok: false; error: string }> {
  const userId = (await getFounderSession())?.userId;
  if (!userId) {
    return { ok: false, error: 'Please sign in again.' };
  }
  const problem = hoursProblem(input);
  if (problem) {
    return { ok: false, error: problem };
  }
  const value = parseBookingHours(input);
  await database.setting.upsert({
    where: { key: BOOKING_HOURS_KEY },
    create: { key: BOOKING_HOURS_KEY, value, updatedBy: userId },
    update: { value, updatedBy: userId },
  });
  revalidatePath('/settings/booking');
  return { ok: true };
}

/**
 * Save the booking page from Settings → Booking. An empty link clears it,
 * which takes the "Book a call" button off every page at once.
 */
export async function saveBookingSettings(input: {
  url: string;
  hostName: string;
  showToSellers: boolean;
  calendarEmail: string;
}): Promise<SaveBookingResult> {
  const userId = (await getFounderSession())?.userId;
  if (!userId) {
    return { ok: false, error: 'Please sign in again.' };
  }

  if (!input.url.trim()) {
    await database.setting.deleteMany({ where: { key: BOOKING_SETTING_KEY } });
    revalidatePath('/settings/booking');
    return { ok: true, settings: null };
  }

  const url = normaliseBookingUrl(input.url);
  if (!url) {
    return {
      ok: false,
      error:
        'That does not look like a booking link. Copy the full link, starting https://',
    };
  }

  const calendarEmail = normaliseCalendarEmail(input.calendarEmail);
  if (input.calendarEmail.trim() && !calendarEmail) {
    return {
      ok: false,
      error: 'That calendar email does not look right. Use Ant’s Google email.',
    };
  }

  const settings: BookingSettings = {
    url,
    hostName: normaliseHostName(input.hostName),
    showToSellers: input.showToSellers === true,
    calendarEmail,
  };

  await database.setting.upsert({
    where: { key: BOOKING_SETTING_KEY },
    create: { key: BOOKING_SETTING_KEY, value: settings },
    update: { value: settings },
  });
  revalidatePath('/settings/booking');
  return { ok: true, settings };
}
