/**
 * The founder's booking page: one link, set in Settings → Booking, that
 * sellers use to pick a time for a call themselves instead of a round of
 * "does Tuesday work?" emails.
 *
 * Pure: no database, no env. The link is stored as a `Setting` row
 * (`BOOKING_SETTING_KEY`) so it can change without a deploy; `settings.ts`
 * reads it. Any booking page works (Calendly, Google appointment schedule,
 * Cal.com). Only Calendly reports bookings back to us, through
 * `/webhooks/calendly`, which matches them on `utm_content`.
 */

export const BOOKING_SETTING_KEY = 'booking.link';

export type BookingSettings = {
  /** The booking page, https only. */
  url: string;
  /** Who takes the call, as sellers see it ("Ant"). Null hides the name. */
  hostName: string | null;
  /** Off by default: the link shows to sellers only once a person says so. */
  showToSellers: boolean;
  /**
   * The Google calendar the bookings land in (Ant's Google email). The
   * google-sync cron reads it for bookings by an enquiry's seller. Null:
   * no reading, so no automatic logging.
   */
  calendarEmail: string | null;
};

/**
 * Accept a pasted booking link only if it is a real https URL. Returns null
 * rather than guessing a fix: a broken link in front of a seller is worse
 * than no link.
 */
export const normaliseBookingUrl = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !url.hostname.includes('.')) {
    return null;
  }
  return url.toString();
};

const HOST_NAME_MAX = 40;

export const normaliseHostName = (
  raw: string | null | undefined
): string | null => {
  const trimmed = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return null;
  }
  return trimmed.slice(0, HOST_NAME_MAX);
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A Google account email, lower-cased; null if it is not one. */
export const normaliseCalendarEmail = (
  raw: string | null | undefined
): string | null => {
  const trimmed = (raw ?? '').trim().toLowerCase();
  return EMAIL_RE.test(trimmed) ? trimmed : null;
};

/** Read the stored Setting value. Anything malformed reads as "not set". */
export const parseBookingSettings = (
  value: unknown
): BookingSettings | null => {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const v = value as Record<string, unknown>;
  const url = typeof v.url === 'string' ? normaliseBookingUrl(v.url) : null;
  if (!url) {
    return null;
  }
  return {
    url,
    hostName: normaliseHostName(
      typeof v.hostName === 'string' ? v.hostName : null
    ),
    showToSellers: v.showToSellers === true,
    calendarEmail: normaliseCalendarEmail(
      typeof v.calendarEmail === 'string' ? v.calendarEmail : null
    ),
  };
};

const isCalendly = (url: URL): boolean =>
  url.hostname === 'calendly.com' || url.hostname.endsWith('.calendly.com');

/**
 * The booking link for one enquiry, lead or deal.
 *
 * `utm_content` carries our id so the Calendly webhook can file the booking
 * against the right record. On Calendly the seller's name and email are
 * filled in for them (Calendly's documented `name` / `email` parameters);
 * other booking pages just ignore the extra parameters.
 */
export const bookingLinkFor = (
  base: string,
  input: {
    refId?: string | null;
    name?: string | null;
    email?: string | null;
  } = {}
): string => {
  const url = new URL(base);
  url.searchParams.set('utm_source', 'bellwood');
  if (input.refId) {
    url.searchParams.set('utm_content', input.refId);
  }
  if (isCalendly(url)) {
    const name = input.name?.trim();
    const email = input.email?.trim();
    if (name) {
      url.searchParams.set('name', name);
    }
    if (email) {
      url.searchParams.set('email', email);
    }
  }
  return url.toString();
};

/**
 * Marker written into `DealUpdate.metadata.booking` by the Calendly webhook.
 * Kept as metadata on a `note`, not a new DealUpdateKind, so no schema
 * change is needed.
 */
export type BookingMarker = 'booked' | 'cancelled';

const bookingMarker = (metadata: unknown): BookingMarker | null => {
  if (!metadata || typeof metadata !== 'object') {
    return null;
  }
  const v = (metadata as Record<string, unknown>).booking;
  return v === 'booked' || v === 'cancelled' ? v : null;
};

/**
 * The update that says a call is booked, or null if none is (or the latest
 * booking was cancelled). `updates` must be newest first.
 */
export const findBookedCall = <T extends { metadata: unknown }>(
  updates: T[]
): T | null => {
  const latest = updates.find((u) => bookingMarker(u.metadata) !== null);
  return latest && bookingMarker(latest.metadata) === 'booked' ? latest : null;
};

/** "Thu 3 Dec, 10:30" in UK time, whatever zone the server runs in. */
export const formatUkTime = (d: Date): string =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(d)
    .replace(' at ', ', ');
