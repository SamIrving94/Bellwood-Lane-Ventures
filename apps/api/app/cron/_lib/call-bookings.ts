import { formatUkTime } from '@repo/calendly/booking';
import { getBookingSettings } from '@repo/calendly/settings';
import { database } from '@repo/database';
import { bookCallOnCard, cancelCallOnCard } from '@repo/database/booked-call';
import { cardOfQuote } from '@repo/database/pipeline';
import { recordDealUpdate } from '@repo/deal-updates';
import {
  type BookingEventRead,
  GoogleApiError,
  getGoogleSession,
  getLink,
  listChangedCalendarEvents,
  matchBookingToQuote,
  readBookingEvent,
  setLink,
} from '@repo/google';
import { log } from '@repo/observability/log';
import { notifyDeal } from '@repo/push';

/**
 * Log sellers' call bookings from Ant's Google calendar (google-sync cron).
 *
 * Google's booking page (appointment schedule) sends no webhook, so we
 * read the calendar instead. Each run lists the events changed since the
 * last run and acts only on:
 *   - an event with a guest whose email is exactly ONE enquiry's email:
 *     "Call booked" (or "Call moved") on that seller's timeline and quote,
 *     the call as the next step on their card, plus a FounderAction;
 *   - an event we already logged that is now cancelled: "Call cancelled".
 * Every other event is ignored and nothing about it is stored.
 *
 * Duplicates are impossible across runs: each FounderAction carries a
 * dedupKey of event id + start time, claimed before anything is written.
 */

/** Stored as Setting `google:call-bookings`. Settings → Booking shows it. */
export type CallBookingSyncState = {
  /** Read changes since here next time (ISO). */
  cursor: string | null;
  lastRunAt: string;
  lastError: string | null;
  /** Bookings and cancellations logged on the last good run. */
  lastLogged: number;
};

export const CALL_BOOKINGS_LINK = 'call-bookings';

const FIRST_RUN_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
/** Re-read a few minutes either side of the cursor; dedupKeys absorb repeats. */
const OVERLAP_MS = 5 * 60 * 1000;
/** A booking for a call long past is history, not news. */
const PAST_GRACE_MS = 24 * 60 * 60 * 1000;

type QuoteRow = {
  id: string;
  address: string;
  postcode: string;
  contactName: string;
  contactEmail: string;
};

export const syncCallBookings = async (
  now = new Date()
): Promise<
  { skipped: string } | { error: string } | { logged: number; read: number }
> => {
  const settings = await getBookingSettings();
  if (!settings?.calendarEmail) {
    return { skipped: 'no calendar set in Settings → Booking' };
  }
  const session = await getGoogleSession();
  if (!session) {
    return { skipped: 'Google not connected' };
  }

  const state = await getLink<CallBookingSyncState>(CALL_BOOKINGS_LINK);
  const since = state?.cursor
    ? new Date(new Date(state.cursor).getTime() - OVERLAP_MS)
    : new Date(now.getTime() - FIRST_RUN_LOOKBACK_MS);

  let events: Record<string, unknown>[];
  try {
    events = await listChangedCalendarEvents(
      session,
      settings.calendarEmail,
      since
    );
  } catch (error) {
    const message =
      error instanceof GoogleApiError && [403, 404].includes(error.status)
        ? `Cannot read ${settings.calendarEmail}'s calendar. Share it with the Kept Google account ("See all event details").`
        : error instanceof Error
          ? error.message
          : String(error);
    await setLink(CALL_BOOKINGS_LINK, {
      cursor: state?.cursor ?? null,
      lastRunAt: now.toISOString(),
      lastError: message,
      lastLogged: 0,
    } satisfies CallBookingSyncState);
    return { error: message };
  }

  const reads = events
    .map((e) => readBookingEvent(e))
    .filter((r): r is BookingEventRead => r !== null)
    .filter(
      (r) =>
        r.kind === 'cancelled' ||
        r.start.getTime() >= now.getTime() - PAST_GRACE_MS
    );

  const quotesByEmail = await loadQuotesByEmail(
    reads.flatMap((r) => (r.kind === 'active' ? r.guestEmails : []))
  );

  let logged = 0;
  let failed = 0;
  for (const read of reads) {
    try {
      const did =
        read.kind === 'active'
          ? await logBooking(read, quotesByEmail)
          : await logCancellation(read.eventId);
      if (did) {
        logged += 1;
      }
    } catch (error) {
      // One bad event must not stop the rest, nor be skipped for good: the
      // cursor stays put below, so the next run reads it again, and the
      // dedupKeys stop the events that did succeed from logging twice.
      failed += 1;
      log.warn('call-bookings: event failed', {
        eventId: read.eventId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  await setLink(CALL_BOOKINGS_LINK, {
    cursor: failed > 0 ? (state?.cursor ?? null) : now.toISOString(),
    lastRunAt: now.toISOString(),
    lastError:
      failed > 0
        ? `${failed} booking${failed === 1 ? '' : 's'} could not be logged; retrying next check.`
        : null,
    lastLogged: logged,
  } satisfies CallBookingSyncState);
  return { logged, read: reads.length };
};

/** Enquiries whose contact email is one of these (exact, case-insensitive). */
const loadQuotesByEmail = async (
  emails: string[]
): Promise<Map<string, QuoteRow[]>> => {
  const unique = [...new Set(emails)];
  const map = new Map<string, QuoteRow[]>();
  if (unique.length === 0) {
    return map;
  }
  const rows = await database.quoteRequest.findMany({
    where: {
      OR: unique.map((email) => ({
        contactEmail: { equals: email, mode: 'insensitive' as const },
      })),
    },
    select: {
      id: true,
      address: true,
      postcode: true,
      contactName: true,
      contactEmail: true,
    },
  });
  for (const row of rows) {
    const key = row.contactEmail.trim().toLowerCase();
    map.set(key, [...(map.get(key) ?? []), row]);
  }
  return map;
};

/** The newest update we wrote for this calendar event, if any. */
const lastUpdateForEvent = (eventId: string) =>
  database.dealUpdate.findFirst({
    where: { metadata: { path: ['googleEventId'], equals: eventId } },
    orderBy: { createdAt: 'desc' },
    select: { id: true, quoteRequestId: true, metadata: true },
  });

/** Claim a FounderAction by dedupKey; false if this exact change was seen. */
const claim = async (
  data: Parameters<typeof database.founderAction.create>[0]['data']
): Promise<boolean> => {
  try {
    await database.founderAction.create({ data });
    return true;
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') {
      return false;
    }
    throw error;
  }
};

const logBooking = async (
  read: Extract<BookingEventRead, { kind: 'active' }>,
  quotesByEmail: Map<string, QuoteRow[]>
): Promise<boolean> => {
  const match = matchBookingToQuote(read.guestEmails, quotesByEmail);
  if (match.kind === 'none') {
    return false; // Not a seller's booking: ignored, nothing stored.
  }
  const startIso = read.start.toISOString();
  const when = formatUkTime(read.start);

  if (match.kind === 'several') {
    return claim({
      type: 'general',
      priority: 'high',
      title: `Call booked: ${when}, check which enquiry`,
      description: `A seller booked a call for ${when}. Their email matches ${match.quotes.length} enquiries, so it was not filed: ${match.quotes.map((q) => `/quotes/${q.id}`).join(', ')}`,
      agent: 'liaison',
      dedupKey: `gcal:${read.eventId}:${startIso}`,
      metadata: {
        source: 'google_calendar',
        googleEventId: read.eventId,
        startTime: startIso,
        quoteRequestIds: match.quotes.map((q) => q.id),
      },
    });
  }

  const quote = match.quote;
  const previous = await lastUpdateForEvent(read.eventId);
  const prevMeta = (previous?.metadata ?? {}) as Record<string, unknown>;
  if (prevMeta.booking === 'booked' && prevMeta.startTime === startIso) {
    return false; // Already logged at this time (event edited otherwise).
  }
  const moved = prevMeta.booking === 'booked';

  const claimed = await claim({
    type: 'general',
    priority: 'high',
    title: `${moved ? 'Call moved' : 'Call booked'}: ${quote.address}, ${quote.postcode}`,
    description: `${quote.contactName} ${moved ? 'moved their call to' : 'booked a call for'} ${when}. Quote: /quotes/${quote.id}`,
    agent: 'liaison',
    dedupKey: `gcal:${read.eventId}:${startIso}`,
    metadata: {
      source: 'google_calendar',
      googleEventId: read.eventId,
      quoteRequestId: quote.id,
      startTime: startIso,
    },
  });
  if (!claimed) {
    return false;
  }

  // The seller's own timeline (track page). No email from us: Google has
  // already sent the invite.
  await recordDealUpdate({
    quoteRequestId: quote.id,
    kind: 'note',
    title: moved ? 'Call moved' : 'Call booked',
    detail: `${when}, UK time. The invite is in your email.`,
    metadata: {
      booking: 'booked',
      startTime: startIso,
      googleEventId: read.eventId,
    },
    skipNotify: true,
    notifiedBy: 'google-calendar',
  });
  // Their card: the call is its next step, and a New card moves to Talking.
  try {
    const dealId = await cardOfQuote(database, quote.id);
    if (dealId) {
      await bookCallOnCard(database, dealId, { at: read.start, moved });
      // The phone alert, for a new booking only (a moved call is not news).
      if (!moved) {
        await notifyDeal('call_booked', dealId);
      }
    }
  } catch (error) {
    log.warn('call bookings: card not updated', { quoteId: quote.id, error });
  }
  return true;
};

const logCancellation = async (eventId: string): Promise<boolean> => {
  const previous = await lastUpdateForEvent(eventId);
  const prevMeta = (previous?.metadata ?? {}) as Record<string, unknown>;
  // Only a call we logged as booked can be cancelled; anything else in the
  // calendar being deleted is none of our business.
  if (!previous?.quoteRequestId || prevMeta.booking !== 'booked') {
    return false;
  }
  const quote = await database.quoteRequest.findUnique({
    where: { id: previous.quoteRequestId },
    select: { id: true, address: true, postcode: true, contactName: true },
  });
  if (!quote) {
    return false;
  }

  const claimed = await claim({
    type: 'general',
    priority: 'medium',
    title: `Call cancelled: ${quote.address}, ${quote.postcode}`,
    description: `${quote.contactName}'s call was cancelled. Quote: /quotes/${quote.id}`,
    agent: 'liaison',
    dedupKey: `gcal:${eventId}:cancelled:${previous.id}`,
    metadata: {
      source: 'google_calendar',
      googleEventId: eventId,
      quoteRequestId: quote.id,
    },
  });
  if (!claimed) {
    return false;
  }

  await recordDealUpdate({
    quoteRequestId: quote.id,
    kind: 'note',
    title: 'Call cancelled',
    detail: 'You can book another time from this page whenever suits.',
    metadata: { booking: 'cancelled', googleEventId: eventId },
    skipNotify: true,
    notifiedBy: 'google-calendar',
  });
  try {
    const dealId = await cardOfQuote(database, quote.id);
    if (dealId) {
      await cancelCallOnCard(database, dealId);
    }
  } catch (error) {
    log.warn('call bookings: card not updated', { quoteId: quote.id, error });
  }
  return true;
};
