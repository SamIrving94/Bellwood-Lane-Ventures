import { ukOn } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { cn } from '@repo/design-system/lib/utils';
import {
  getGoogleStatus,
  getPartnerSheetUrl,
  googleRedirectUri,
  listExtraMailboxes,
} from '@repo/google';
import {
  CalendarIcon,
  FolderIcon,
  type LucideIcon,
  MailIcon,
  MailOpenIcon,
  SunriseIcon,
  TagIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { CopyButton } from '../../components/copy-button';
import { Page, Panel, Section } from '../../components/page-frame';
import { EDGE_BUTTON, buttonStyle } from '../../components/seller/button-style';
import { Disconnect, PartnerSheet, RemoveMailbox } from './google-parts';

export const metadata: Metadata = {
  title: 'Google — Kept',
  description: 'Connect the Kept Google account',
};

export const dynamic = 'force-dynamic';

/** Why Google sent us back without connecting (/api/google/callback). */
const ERRORS: Record<string, string> = {
  not_configured:
    'The Google keys are not in Vercel yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, deploy again, then try once more.',
  state: 'That sign-in had run out of time. Tap Connect again.',
  cancelled: 'You cancelled on the Google screen. Nothing was connected.',
  exchange_failed:
    'Google said no. Check that the redirect link below is in Google Cloud, letter for letter.',
  no_refresh_token: 'Google did not finish. Tap Connect again.',
  no_email: 'Google did not say which account that was. Tap Connect again.',
  personal_account:
    'That was a personal Gmail account. Sign in with the Kept account instead. Nothing was connected.',
  no_main: 'Connect the main Kept account first. Then you can add more.',
  is_main: 'That is the main account. We read it already.',
  other_domain:
    'Only Kept mailboxes can be added, and that is not one. Nothing was added.',
};

const WHAT_IT_DOES: { icon: LucideIcon; title: string; about: string }[] = [
  {
    icon: MailIcon,
    title: 'Drafts in Gmail',
    about: 'An email you have checked can go to your drafts. You press send.',
  },
  {
    icon: CalendarIcon,
    title: 'Your calendar',
    about:
      'Viewings go in it, with a reminder of when the offer is due: two working days later.',
  },
  {
    icon: MailOpenIcon,
    title: 'The email log',
    about:
      'Emails with a seller or their solicitor are kept with that seller. We store nothing else.',
  },
  {
    icon: FolderIcon,
    title: 'A Drive folder for each home',
    about: 'Made when a home is valued: photos, legal, offer and sold prices.',
  },
  {
    icon: TagIcon,
    title: 'Labels',
    about:
      'Mail about your sellers is labelled, and mail from solicitors gets a star.',
  },
  {
    icon: SunriseIcon,
    title: 'A morning email',
    about: 'One short email with the day’s viewings, offers due and drafts.',
  },
];

function Note({ good, children }: { good: boolean; children: ReactNode }) {
  return (
    <Panel
      className={cn(
        'animate-rise py-4 font-medium',
        good
          ? 'border-good-line bg-good-soft text-good-ink'
          : 'border-bad-line bg-bad-soft text-bad-ink'
      )}
    >
      <p role="status">{children}</p>
    </Panel>
  );
}

const since = (iso: string | null | undefined) =>
  iso ? `Connected ${ukOn(new Date(iso))}` : 'Connected a while ago';

const GoogleSettingsPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string; added?: string }>;
}) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [came, status, extras, sheetUrl, asked] = await Promise.all([
    searchParams,
    getGoogleStatus(),
    listExtraMailboxes(),
    getPartnerSheetUrl(),
    headers(),
  ]);

  // Built from the address this page was opened on, because that is the
  // address the Connect button will send Google back to.
  const host = asked.get('x-forwarded-host') ?? asked.get('host');
  const proto = asked.get('x-forwarded-proto') ?? 'https';
  const backTo = googleRedirectUri(`${proto}://${host}`);

  return (
    <Page
      title="Google"
      intro="Your drafts, calendar and email log use the Kept Google account. Nothing is ever sent to a seller from here."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      {came.error && (
        <Note good={false}>
          {ERRORS[came.error] ?? 'Something went wrong. Tap Connect again.'}
        </Note>
      )}
      {came.connected && status.connected && (
        <Note good>Connected. Everything on this page is now on.</Note>
      )}
      {came.added && (
        <Note good>
          Added. Its emails about sellers reach the log within 30 minutes.
        </Note>
      )}

      {status.connected ? (
        <Panel className="flex flex-wrap items-center justify-between gap-x-4 py-4 pr-3">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="font-semibold text-base">{status.email}</p>
            <p className="text-muted-foreground text-sm">
              {since(status.connectedAt)}
            </p>
          </div>
          <Disconnect email={status.email ?? 'the account'} />
        </Panel>
      ) : (
        <Panel className="flex flex-col gap-4">
          <div>
            <p className="font-semibold text-base">
              {status.broken
                ? `Google has stopped letting us in to ${status.email}.`
                : 'Google is not connected yet.'}
            </p>
            <p className="text-muted-foreground [overflow-wrap:anywhere]">
              {status.configured
                ? 'Sign in with the Kept account, not a personal one.'
                : 'First add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel, on both projects, and deploy again.'}
            </p>
          </div>
          {status.configured && (
            <div className="flex">
              <a href="/api/google/connect" className={buttonStyle(true)}>
                {status.broken ? 'Connect it again' : 'Connect Google'}
              </a>
            </div>
          )}
          <div className="border-t pt-4 text-sm">
            <p className="text-muted-foreground">
              Google Cloud needs this redirect link, letter for letter:
            </p>
            <p className="flex flex-wrap items-center gap-x-2">
              <span className="min-w-0 break-all">{backTo}</span>
              <CopyButton text={backTo} className={EDGE_BUTTON} />
            </p>
          </div>
        </Panel>
      )}

      {status.connected && (
        <Section
          title="Other Kept mailboxes"
          intro="Their emails about sellers go in the email log too. We use them for nothing else, and only Kept accounts can be added."
        >
          <Panel flush>
            {extras.length > 0 && (
              <ul className="border-b">
                {extras.map((m) => (
                  <li
                    key={m.email}
                    className="flex min-h-[4.25rem] items-center gap-3 border-t py-3 pr-3 pl-5 first:border-t-0"
                  >
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <p className="font-semibold text-base leading-snug">
                        {m.email}
                      </p>
                      <p
                        className={cn(
                          'text-sm',
                          m.broken
                            ? 'font-medium text-warn-ink'
                            : 'text-muted-foreground'
                        )}
                      >
                        {m.broken
                          ? 'Google has stopped letting us in. Remove it, then add it again.'
                          : since(m.connectedAt)}
                      </p>
                    </div>
                    <RemoveMailbox email={m.email} />
                  </li>
                ))}
              </ul>
            )}
            <div className="flex p-5">
              <a
                href="/api/google/connect?mailbox=1"
                className={buttonStyle(false)}
              >
                Add a mailbox
              </a>
            </div>
          </Panel>
        </Section>
      )}

      {status.connected && (
        <Section
          title="Partner sheet"
          intro="A Google Sheet of the Pipeline with no names, addresses or prices. It is updated each morning, and nobody sees it until you share it."
        >
          <Panel>
            <PartnerSheet sheetUrl={sheetUrl} />
          </Panel>
        </Section>
      )}

      <Section title="What it does for you">
        <Panel>
          <ul className="flex flex-col gap-5">
            {WHAT_IT_DOES.map(({ icon: Icon, title, about }) => (
              <li key={title} className="flex gap-4">
                <Icon
                  aria-hidden
                  className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                />
                <div className="min-w-0">
                  <p className="font-semibold">{title}</p>
                  <p className="text-muted-foreground">{about}</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </Section>
    </Page>
  );
};

export default GoogleSettingsPage;
