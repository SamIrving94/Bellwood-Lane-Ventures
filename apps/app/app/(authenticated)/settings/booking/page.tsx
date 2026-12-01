import { auth } from '@repo/auth/server';
import { getBookingSettings } from '@repo/calendly/settings';
import { getGoogleStatus, getLink } from '@repo/google';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '../../components/header';
import { BookingForm } from './booking-form';

export const metadata: Metadata = {
  title: 'Booking — Kept',
  description: 'Let sellers book a call in your calendar',
};

export const dynamic = 'force-dynamic';

/** Written by the google-sync cron (apps/api cron/_lib/call-bookings.ts). */
type SyncState = {
  lastRunAt: string;
  lastError: string | null;
  lastLogged: number;
};

const steps = (keptAccount: string | null) =>
  [
    [
      'Make a booking page in Google Calendar',
      'Ant opens Google Calendar on Ant’s own account and presses Create → Appointment schedule. Set the call length and the hours for calls, then save. Ant’s busy times are blocked automatically.',
    ],
    [
      'Copy the link',
      'Open the schedule, press Share, and copy the booking page link.',
    ],
    [
      'Let Kept see the bookings',
      keptAccount
        ? `Skip this if Ant’s Google account is ${keptAccount}. Otherwise, in Google Calendar: Settings → Ant’s calendar → Share with specific people → add ${keptAccount} → “See all event details”.`
        : 'Connect the Kept Google account first (Settings → Google). Then share Ant’s calendar with it: Settings → Ant’s calendar → Share with specific people → “See all event details”.',
    ],
    [
      'Fill in the form above',
      'Paste the link, name “Ant”, put Ant’s Google email in “Calendar the bookings land in”, tick “Show it to sellers”, save.',
    ],
    [
      'Check it is working',
      'Within 30 minutes the box below says “Working”. Book a test call with your own email after sending a test enquiry from the site: it shows on that quote.',
    ],
  ] as const;

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const BookingSettingsPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  const [settings, google, sync] = await Promise.all([
    getBookingSettings(),
    getGoogleStatus(),
    getLink<SyncState>('call-bookings'),
  ]);
  const keptAccount = google.connected ? (google.email ?? null) : null;

  return (
    <>
      <Header
        pages={[{ title: 'Settings', url: '/settings' }]}
        page="Booking"
      />
      <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
        <div>
          <h1 className="font-semibold text-2xl tracking-tight">Booking</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground text-sm">
            Sellers pick a time for a call in Ant’s Google Calendar. We spot
            each booking and log it on the quote, in Actions and on the seller’s
            track page.
          </p>
        </div>

        <section className="rounded-xl border p-5">
          <BookingForm initial={settings} />
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">Automatic logging</h2>
          <div className="mt-2 text-sm">
            {settings?.calendarEmail ? (
              keptAccount ? (
                sync ? (
                  sync.lastError ? (
                    <p className="text-red-700 dark:text-red-300">
                      Not working. {sync.lastError}
                    </p>
                  ) : (
                    <p className="text-emerald-700 dark:text-emerald-300">
                      Working. Last checked {formatTime(sync.lastRunAt)}.{' '}
                      {sync.lastLogged === 1
                        ? '1 booking change logged on that check.'
                        : `${sync.lastLogged} booking changes logged on that check.`}
                    </p>
                  )
                ) : (
                  <p className="text-muted-foreground">
                    Waiting for the first check. It runs every 30 minutes.
                  </p>
                )
              ) : (
                <p className="text-muted-foreground">
                  Google is not connected.{' '}
                  <Link
                    href="/settings/google"
                    className="text-primary hover:underline"
                  >
                    Connect it in Settings → Google
                  </Link>
                  .
                </p>
              )
            ) : (
              <p className="text-muted-foreground">
                Off. Add Ant’s Google email above to log bookings automatically.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">How to set it up</h2>
          <ol className="mt-3 space-y-3">
            {steps(keptAccount).map(([title, text], i) => (
              <li key={title} className="flex gap-3 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-xs">
                  {i + 1}
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
};

export default BookingSettingsPage;
