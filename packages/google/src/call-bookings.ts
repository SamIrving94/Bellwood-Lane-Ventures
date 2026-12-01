/**
 * Spot sellers' call bookings in Ant's Google calendar.
 *
 * A Google Calendar booking page (appointment schedule) has no webhook:
 * nothing tells us when someone books. But each booking is an ordinary
 * event in Ant's calendar with the booker as a guest. So the google-sync
 * cron reads the calendar's recent changes and keeps ONLY events with a
 * guest whose email is exactly an enquiry's email. Everything else in the
 * calendar is ignored and leaves no trace (same rule as the email log).
 *
 * Pure: no database, no Google. Tested in __tests__/call-bookings.test.ts.
 */

/** The parts of a Calendar API event we read. */
export type CalendarEventLike = {
  id?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
  attendees?: {
    email?: string;
    self?: boolean;
    organizer?: boolean;
    responseStatus?: string;
  }[];
};

export type BookingEventRead =
  | { kind: 'active'; eventId: string; start: Date; guestEmails: string[] }
  | { kind: 'cancelled'; eventId: string };

/**
 * What one changed event means. Cancelled events often come back with
 * only an id, so a cancellation is matched later by its event id, never
 * by guests. Null: not something we act on (no id, all-day, no guests).
 */
export const readBookingEvent = (
  event: CalendarEventLike
): BookingEventRead | null => {
  if (!event.id) {
    return null;
  }
  if (event.status === 'cancelled') {
    return { kind: 'cancelled', eventId: event.id };
  }
  // A booking is always at a time; all-day markers ("Offer due") are not.
  const startRaw = event.start?.dateTime;
  if (!startRaw) {
    return null;
  }
  const start = new Date(startRaw);
  if (Number.isNaN(start.getTime())) {
    return null;
  }
  const guests = (event.attendees ?? []).filter(
    (a) => a.email && !a.self && !a.organizer
  );
  // Every guest said no: the seller called it off from their invite.
  if (
    guests.length > 0 &&
    guests.every((a) => a.responseStatus === 'declined')
  ) {
    return { kind: 'cancelled', eventId: event.id };
  }
  const guestEmails = [
    ...new Set(guests.map((a) => (a.email as string).trim().toLowerCase())),
  ];
  if (guestEmails.length === 0) {
    return null;
  }
  return { kind: 'active', eventId: event.id, start, guestEmails };
};

export type BookingMatch<Q> =
  | { kind: 'one'; quote: Q }
  | { kind: 'several'; quotes: Q[] }
  | { kind: 'none' };

/**
 * Which enquiry a booking belongs to. Filed only when exactly ONE enquiry
 * has a guest's email: two enquiries from the same address are left for a
 * person, never guessed (a booking on the wrong seller's timeline is a
 * privacy problem, same as the email log's `resolveDeal`).
 */
export const matchBookingToQuote = <Q extends { id: string }>(
  guestEmails: string[],
  quotesByEmail: Map<string, Q[]>
): BookingMatch<Q> => {
  const found = new Map<string, Q>();
  for (const email of guestEmails) {
    for (const q of quotesByEmail.get(email) ?? []) {
      found.set(q.id, q);
    }
  }
  const quotes = [...found.values()];
  if (quotes.length === 1) {
    return { kind: 'one', quote: quotes[0] as Q };
  }
  return quotes.length === 0 ? { kind: 'none' } : { kind: 'several', quotes };
};
