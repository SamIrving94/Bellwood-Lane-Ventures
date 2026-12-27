'use client';

import { useFunnelTrack } from '@/lib/use-funnel-track';

/** The founder's booking page, as `/api/quote` returns it (Settings → Booking). */
export type BookingLink = { url: string; hostName: string | null };

/** Read `booking` off the `/api/quote` reply. Anything unexpected: no button. */
export const readBookingLink = (json: unknown): BookingLink | null => {
  const b = (json as { booking?: unknown } | null)?.booking as
    | { url?: unknown; hostName?: unknown }
    | null
    | undefined;
  if (!b || typeof b.url !== 'string' || !b.url.startsWith('https://')) {
    return null;
  }
  return {
    url: b.url,
    hostName: typeof b.hostName === 'string' ? b.hostName : null,
  };
};

/**
 * "Rather choose the time yourself?" under the enquiry thank-you. An
 * alternative to waiting for us, never a replacement: the 24-hour promise
 * above it still stands. Renders nothing when no booking page is switched
 * on, so the thank-you reads exactly as before.
 */
export function BookCallLink({
  booking,
  place,
  buttonOnly = false,
}: {
  booking: BookingLink | null;
  /** Which screen it is on, for the funnel. */
  place: string;
  /** Just the button, for a card that already says why. */
  buttonOnly?: boolean;
}) {
  const track = useFunnelTrack();
  if (!booking) {
    return null;
  }
  return (
    <div className={buttonOnly ? 'mt-4' : 'mt-5 border-hair border-t pt-5'}>
      {!buttonOnly && (
        <p className="t-body mb-3">Rather choose the time yourself?</p>
      )}
      <a
        href={booking.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track('book_call_clicked', { place })}
        className="inline-flex min-h-13 items-center gap-2.5 rounded-full bg-leaf px-7 py-3 font-semibold text-[1.0625rem] text-white leading-tight transition-[background-color,transform] duration-150 hover:bg-leaf-dark motion-safe:active:scale-[0.98]"
      >
        {booking.hostName
          ? `Book a call with ${booking.hostName}`
          : 'Book a call'}
        <span aria-hidden>→</span>
      </a>
    </div>
  );
}
