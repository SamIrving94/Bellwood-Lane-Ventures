import { ukOn } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { getBookingSettings } from '@repo/calendly/settings';
import { getGoogleStatus, getLink } from '@repo/google';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FoldRow } from '../../components/fold-row';
import { Page, Panel, Section } from '../../components/page-frame';
import { QUIET_BUTTON } from '../../components/seller/button-style';
import { Steps } from '../../components/steps';
import { BookingForm } from './booking-form';

export const metadata: Metadata = {
  title: 'Booking a call — Kept',
  description: 'Let sellers book a call in your calendar',
};

export const dynamic = 'force-dynamic';

/** Written by the google-sync cron (apps/api cron/_lib/call-bookings.ts). */
type SyncState = {
  lastRunAt: string;
  lastError: string | null;
  lastLogged: number;
};

const steps = (kept: string | null) => [
  {
    title: 'Make a booking page in Google Calendar',
    text: 'Ant opens Google Calendar and taps Create, then Appointment schedule. Choose how long a call is and which hours suit. Busy times are blocked by themselves.',
  },
  {
    title: 'Copy the link',
    text: 'Open the schedule, tap Share, and copy the booking page link.',
  },
  {
    title: 'Let Kept see the bookings',
    text: kept
      ? `Skip this if Ant’s own Google account is ${kept}. If not, open Settings in Google Calendar, pick Ant’s calendar, then Share with specific people. Add ${kept} and choose “See all event details”.`
      : 'Connect Google first, in Settings. Then share Ant’s calendar with that account, and choose “See all event details”.',
  },
  {
    title: 'Fill in this page',
    text: 'Paste the link, say who takes the call, and add the Google email the bookings land in. Then tap Save.',
  },
  {
    title: 'Try it',
    text: 'Send a test enquiry from the website, then book a call with the same email. It shows on that card within 30 minutes.',
  },
];

/** Whether bookings reach the cards by themselves, in one line. */
function Working({
  asked,
  connected,
  sync,
}: { asked: boolean; connected: boolean; sync: SyncState | null }) {
  if (!asked) {
    return (
      <p>
        Bookings do not reach the cards yet. Add the calendar’s email above.
      </p>
    );
  }
  if (!connected) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="font-medium text-warn-ink">Google is not connected.</p>
        <Link href="/settings/google" className={QUIET_BUTTON}>
          Connect it
        </Link>
      </div>
    );
  }
  if (!sync) {
    return <p>Waiting for the first look. We look every 30 minutes.</p>;
  }
  const when = ukOn(new Date(sync.lastRunAt));
  return sync.lastError ? (
    <p className="font-medium text-bad-ink">
      It is not working. {sync.lastError}
    </p>
  ) : (
    <p>It is working. We last looked {when}, and we look every 30 minutes.</p>
  );
}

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
  const kept = google.connected ? (google.email ?? null) : null;
  return (
    <Page
      title="Booking a call"
      intro="Sellers pick a time in Ant’s Google Calendar. The call then becomes the next step on their card."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      <BookingForm initial={settings} />
      <Section title="Is it working?">
        <Panel>
          <Working
            asked={Boolean(settings?.calendarEmail)}
            connected={Boolean(kept)}
            sync={sync}
          />
        </Panel>
      </Section>
      <Panel flush>
        <FoldRow title="How to set it up" status="Five steps" open={!settings}>
          <Steps steps={steps(kept)} />
        </FoldRow>
      </Panel>
    </Page>
  );
};

export default BookingSettingsPage;
