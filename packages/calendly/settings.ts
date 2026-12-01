import 'server-only';

import { database } from '@repo/database';
import {
  BOOKING_SETTING_KEY,
  type BookingSettings,
  bookingLinkFor,
  parseBookingSettings,
} from './booking';

/** The saved booking page, or null if none is set (or the read fails). */
export const getBookingSettings = async (): Promise<BookingSettings | null> => {
  try {
    const row = await database.setting.findUnique({
      where: { key: BOOKING_SETTING_KEY },
    });
    return parseBookingSettings(row?.value);
  } catch {
    // A booking button is a nice-to-have. A failed read must never break the
    // enquiry form or the track page, so it just reads as "not set".
    return null;
  }
};

export type SellerBookingLink = { url: string; hostName: string | null };

/**
 * The link to put in front of a seller, or null when there is no booking
 * page or the founder has switched it off for sellers.
 */
export const getSellerBookingLink = async (input: {
  refId: string;
  name?: string | null;
  email?: string | null;
}): Promise<SellerBookingLink | null> => {
  const settings = await getBookingSettings();
  if (!settings?.showToSellers) {
    return null;
  }
  return {
    url: bookingLinkFor(settings.url, input),
    hostName: settings.hostName,
  };
};
