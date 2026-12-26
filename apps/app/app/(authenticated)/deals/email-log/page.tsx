import { syncHealth, toEmailCards } from '@/lib/deal-email-view';
import { getEmailLogState } from '@/lib/email-log-db';
import { ukPast } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { getDealMailStatus, getGoogleStatus } from '@repo/google';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { Page, Panel, Section } from '../../components/page-frame';
import { SellerLink } from '../../components/person/seller-link';
import { EmailCard } from '../components/email-card';
import { SwitchOnEmailLog } from '../components/switch-on-email-log';
import {
  type EmailHome,
  EmailMenu,
  PlaceEmail,
  RemoveEmail,
} from './email-tools';

export const metadata: Metadata = {
  title: 'Email log — Kept',
};

export const dynamic = 'force-dynamic';

// Every email Kept has read from Gmail, across all sellers. Three jobs:
//   1. Say whether Gmail is still being read, because "nothing here" means
//      nothing unless it is.
//   2. Place the emails the importer would not guess a seller for.
//   3. Show the latest, with a way to move one or take it out.
// Emails are read by the google-sync cron. Nothing here sends.

const CLOSED = ['completed', 'rejected', 'withdrawn'];

/** Why an email is with this seller. */
const MATCHED_BY: Record<string, string> = {
  thread: 'It is here because it answers one that was already here.',
  participant: 'It is here because of who sent it, or who it went to.',
  postcode: 'It is here because it names their postcode.',
  manual: 'One of us put it here.',
};

const Trouble = ({ children }: { children: ReactNode }) => (
  <div className="rounded-2xl border border-warn-line bg-warn-soft p-5 text-base text-warn-ink">
    {children}
  </div>
);

const homeLabel = (d: {
  sellerName: string | null;
  address: string;
  postcode: string;
}) =>
  [d.sellerName?.trim(), d.address, d.postcode.trim()]
    .filter(Boolean)
    .join(', ');

export default async function EmailLogPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  // Null = the table is not there yet. The page explains instead of failing.
  const loaded = await Promise.all([
    database.dealEmail.findMany({
      where: { dealId: null, removedAt: null },
      orderBy: { sentAt: 'desc' },
      take: 50,
    }),
    database.dealEmail.findMany({
      where: { dealId: { not: null }, removedAt: null },
      orderBy: { sentAt: 'desc' },
      take: 40,
      include: {
        deal: { select: { sellerName: true, address: true, postcode: true } },
      },
    }),
  ]).catch((err) => {
    console.warn('[email-log] email log unavailable', err);
    return null;
  });

  const [google, sync, deals] = await Promise.all([
    getGoogleStatus(),
    getDealMailStatus(),
    database.deal.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 200,
      select: {
        id: true,
        sellerName: true,
        address: true,
        postcode: true,
        status: true,
      },
    }),
  ]);
  const now = new Date();
  const health = syncHealth(sync.lastRunAt);
  // While the table is missing nothing is read or stored, so the page says
  // only that: no "last read", no "nothing waiting".
  const on = loaded !== null;
  const logState = on ? 'current' : await getEmailLogState();
  const gmailAccount = google.connected ? google.email : null;
  const checked = sync.lastRunAt ? ukPast(new Date(sync.lastRunAt), now) : null;

  // Open sellers first: that is where a new email almost always belongs.
  const homes: EmailHome[] = [
    ...deals.filter((d) => !CLOSED.includes(d.status)),
    ...deals.filter((d) => CLOSED.includes(d.status)),
  ].map((d) => ({ id: d.id, label: homeLabel(d) }));

  const [unfiledRows, filedRows] = loaded ?? [[], []];
  const unfiled = toEmailCards(unfiledRows);
  const filed = toEmailCards(filedRows);
  const sellerOf = new Map(filedRows.map((r) => [r.id, r.deal]));

  return (
    <Page
      title="Email log"
      intro="Kept reads your Gmail every half an hour. It keeps emails with a seller or a solicitor, and leaves the rest alone."
      width="text"
    >
      {!google.connected && (
        <Trouble>
          <p className="font-semibold">
            {google.broken
              ? 'Google needs connecting again.'
              : 'Google is not connected.'}
          </p>
          <p>
            Nothing new comes in until it is.{' '}
            <Link
              className="font-semibold text-link hover:underline"
              href="/settings/google"
            >
              Connect it in Settings
            </Link>
          </p>
        </Trouble>
      )}
      {on && google.connected && health === 'stale' && (
        <Trouble>
          <p className="font-semibold">Gmail was last read {checked}.</p>
          <p>
            It should be every half an hour, so something has stopped. Newer
            emails are safe in Gmail and will come in when it starts again.
          </p>
        </Trouble>
      )}
      {!on &&
        (logState === 'current' ? (
          <Trouble>
            <p>The emails could not be read just now. Try again in a minute.</p>
          </Trouble>
        ) : (
          <Panel>
            <SwitchOnEmailLog state={logState} />
          </Panel>
        ))}

      {on && unfiled.length > 0 && (
        <Section
          title="Who are these about?"
          intro="Kept never guesses. Pick the seller and it goes with them."
        >
          <ul className="flex flex-col gap-4">
            {unfiled.map((e) => (
              <li key={e.id}>
                <Panel className="flex flex-col gap-4">
                  <EmailCard email={e} gmailAccount={gmailAccount} />
                  <PlaceEmail emailId={e.id} homes={homes} />
                  <div className="-mt-2 -ml-2">
                    <RemoveEmail emailId={e.id} />
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {on && (
        <Section
          title="Latest"
          intro={
            google.connected && health !== 'stale'
              ? checked
                ? `Last read ${checked}, from ${google.mailboxes.join(' and ')}.`
                : 'The first read is within half an hour.'
              : undefined
          }
        >
          {filed.length === 0 ? (
            <Panel>
              <p className="text-base">
                No emails yet. They come in once a seller or solicitor has an
                email on their card. For any other email, put the{' '}
                <strong className="font-semibold">Kept/Log</strong> label on it
                in Gmail.
              </p>
            </Panel>
          ) : (
            <Panel flush>
              <ul className="divide-y">
                {filed.map((e) => {
                  const seller = sellerOf.get(e.id);
                  const name = seller?.sellerName?.trim() || seller?.address;
                  return (
                    <li key={e.id} className="px-5 pt-4 pb-2">
                      <div className="flex items-start gap-3">
                        {e.dealId && name && (
                          <SellerLink
                            dealId={e.dealId}
                            name={name}
                            className="-my-2 min-w-0 flex-1 truncate py-2 font-semibold text-base text-link hover:underline"
                          >
                            {name}
                          </SellerLink>
                        )}
                        <EmailMenu
                          emailId={e.id}
                          subject={e.subject || 'No subject'}
                          why={
                            e.matchedBy ? MATCHED_BY[e.matchedBy] : undefined
                          }
                          homes={homes}
                        />
                      </div>
                      <EmailCard email={e} gmailAccount={gmailAccount} />
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
        </Section>
      )}
    </Page>
  );
}
