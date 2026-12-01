import { auth } from '@repo/auth/server';
import { getBookingSettings } from '@repo/calendly/settings';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../../components/header';
import { BookingForm } from './booking-form';

export const metadata: Metadata = {
  title: 'Booking — Kept',
  description: 'Let sellers book a call in your calendar',
};

export const dynamic = 'force-dynamic';

const STEPS = [
  [
    'Make a booking page',
    'Ant signs up to Calendly with Ant’s own account (the free plan is fine) and connects Ant’s Google calendar. Busy times are then blocked, and bookings land there. Set the hours for calls.',
  ],
  [
    'Paste Ant’s link here',
    'Name “Ant”, tick “Show it to sellers”, save.',
  ],
  [
    'Sellers book themselves',
    'The call goes straight into Ant’s calendar, and Ant gets Calendly’s email.',
  ],
  [
    'Optional: log bookings here',
    'On a paid Calendly plan, add a webhook to /webhooks/calendly on the api site. Each booking then shows on the quote’s timeline and in Actions.',
  ],
] as const;

const BookingSettingsPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  const settings = await getBookingSettings();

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
            Sellers pick a time for a call in the calendar of whoever owns the
            link below. Paste Ant’s link, and every booking lands in Ant’s
            calendar.
          </p>
        </div>

        <section className="rounded-xl border p-5">
          <BookingForm initial={settings} />
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">How to set it up</h2>
          <ol className="mt-3 space-y-3">
            {STEPS.map(([title, text], i) => (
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
