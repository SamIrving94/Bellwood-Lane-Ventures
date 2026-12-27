import { ukOn } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { getBookingHours } from '@repo/calendly/calls';
import { getBookingSettings } from '@repo/calendly/settings';
import { database } from '@repo/database';
import { getGoogleStatus, getLink } from '@repo/google';
import { ourMobile } from '@repo/sms/host';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FoldRow } from '../../components/fold-row';
import { LinkRow } from '../../components/link-row';
import { Page, Panel, Section } from '../../components/page-frame';
import { EDGE_BUTTON } from '../../components/seller/button-style';
import { Steps } from '../../components/steps';
import { BookingForm } from './booking-form';
import { HoursForm } from './hours-form';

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

const HOW_IT_WORKS = [
  {
    title: 'A seller picks a time',
    text: 'Our text offers three. They answer 1, 2 or 3, or open their page to see more.',
  },
  {
    title: 'We hold it, and text you',
    text: 'They are told you still have to check it. Answer YES or NO to the text.',
  },
  {
    title: 'You say yes',
    text: 'It goes in the calendar, and the seller gets a text to say it is fixed.',
  },
  {
    title: 'Your phone buzzes',
    text: 'Ten minutes before the call, if alerts are on for your phone.',
  },
];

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
        <Link href="/settings/google" className={EDGE_BUTTON}>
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
  const [hours, mobile, settings, google, sync] = await Promise.all([
    getBookingHours(database),
    ourMobile(database),
    getBookingSettings(),
    getGoogleStatus(),
    getLink<SyncState>('call-bookings'),
  ]);
  const kept = google.connected ? (google.email ?? null) : null;
  return (
    <Page
      title="Booking a call"
      intro="Say when you take calls. Sellers pick from those times, and nothing is fixed until you say yes."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      <HoursForm initial={hours} />
      <Section title="How it works">
        <Panel>
          <Steps steps={HOW_IT_WORKS} />
        </Panel>
      </Section>
      <Section title="Is it ready?">
        <Panel flush>
          <LinkRow
            href="/settings/text-number"
            title={mobile ? 'The text to say yes' : 'No mobile is set'}
          >
            {mobile
              ? `Goes to the number ending ${mobile.slice(-3)}`
              : 'Add the number that gets the text'}
          </LinkRow>
          <LinkRow
            href="/settings/google"
            title={kept ? 'The calendar' : 'Google is not connected'}
          >
            {kept
              ? `Goes in ${kept}`
              : 'Connect it, or calls stay in Kept only'}
          </LinkRow>
        </Panel>
      </Section>
      <Panel flush>
        <FoldRow
          title="Use a Google booking page instead"
          status={hours.on ? 'Off while your own hours are on' : undefined}
          open={Boolean(settings) && !hours.on}
        >
          <div className="flex flex-col gap-6">
            <BookingForm initial={settings} />
            <Working
              asked={Boolean(settings?.calendarEmail)}
              connected={Boolean(kept)}
              sync={sync}
            />
            <Steps steps={steps(kept)} />
          </div>
        </FoldRow>
      </Panel>
    </Page>
  );
};

export default BookingSettingsPage;
