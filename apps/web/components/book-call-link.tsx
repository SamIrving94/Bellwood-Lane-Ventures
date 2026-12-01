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
    <div
      className={buttonOnly ? 'mt-2' : 'mt-4 border-[#EFE9DB] border-t pt-4'}
    >
      {!buttonOnly && (
        <p className="text-[13.5px] text-stone-600">
          Rather choose the time yourself?
        </p>
      )}
      <a
        href={booking.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track('book_call_clicked', { place })}
        className="mt-2.5 inline-flex items-center gap-2.5 rounded-full bg-leaf px-6 py-3 font-semibold text-[15px] text-white transition hover:bg-leaf-dark"
      >
        {booking.hostName
          ? `Book a call with ${booking.hostName}`
          : 'Book a call'}
        <span aria-hidden>→</span>
      </a>
    </div>
  );
}
