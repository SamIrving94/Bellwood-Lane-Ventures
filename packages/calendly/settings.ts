import 'server-only';

import { database } from '@repo/database';
import {
  BOOKING_SETTING_KEY,
  type BookingSettings,
  bookingLinkFor,
  parseBookingSettings,
} from './booking';
import { bookingPageOf, getBookingHours } from './calls';
import { webUrl } from './web-url';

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
 * The link to put in front of a seller: our own page when hours are set in
 * the app, else the founder's outside booking page. Null when neither is
 * switched on for sellers.
 */
export const getSellerBookingLink = async (input: {
  refId: string;
  /** The enquiry, when there is one: our own page needs it. */
  quoteRequestId?: string | null;
  name?: string | null;
  email?: string | null;
}): Promise<SellerBookingLink | null> => {
  const { quoteRequestId, ...rest } = input;
  try {
    const hours = await getBookingHours(database);
    if (hours.on) {
      return quoteRequestId
        ? {
            url: await bookingPageOf(database, { quoteRequestId }, webUrl()),
            hostName: hours.hostName,
          }
        : null;
    }
  } catch {
    // As above: no button, rather than a broken page.
    return null;
  }
  const settings = await getBookingSettings();
  if (!settings?.showToSellers) {
    return null;
  }
  return {
    url: bookingLinkFor(settings.url, rest),
    hostName: settings.hostName,
  };
};
