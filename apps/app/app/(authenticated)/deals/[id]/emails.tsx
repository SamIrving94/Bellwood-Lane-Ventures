'use client';

import { findOlderDealEmails } from '@/app/actions/deals/import-email-history';
import { createDealDriveFolder } from '@/app/actions/google';
import { type EmailCardData, gmailComposeUrl } from '@/lib/deal-email-view';
import type { EmailLogState } from '@/lib/email-log-setup';
import {
  ArrowUpRightIcon,
  FolderIcon,
  Loader2Icon,
  MailIcon,
  SearchIcon,
} from 'lucide-react';
import Link from 'next/link';
import { tell } from '../../components/notice';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { ShowMore } from '../../components/show-more';
import { WriteLink } from '../../components/thread/write-link';
import { EmailCard } from '../components/email-card';
import { SwitchOnEmailLog } from '../components/switch-on-email-log';

/**
 * Every Gmail email about this home, the solicitor's too, and its folder in
 * Google Drive. What the seller says is in Messages; this is the paperwork.
 */

const SHOWN_FIRST = 4;

export type EmailsProps = {
  dealId: string;
  /** Null when the log's table is not there yet. */
  emails: EmailCardData[] | null;
  logState: EmailLogState;
  google: {
    connected: boolean;
    broken: boolean;
    email: string | null;
    mailboxes: string[];
  };
  sellerEmail: string | null;
  solicitorEmail: string | null;
  /** What an email from here is about: the home. */
  subject: string;
  folderUrl: string | null;
};

function FindOlder({ dealId }: { dealId: string }) {
  const { busy, save } = useSave();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        save(() => findOlderDealEmails(dealId), {
          say: null,
          after: (found) => tell(found),
        })
      }
      className={`${buttonStyle(false)} flex-none px-4`}
    >
      {busy ? (
        <Loader2Icon aria-hidden className="size-[1.125rem] animate-spin" />
      ) : (
        <SearchIcon aria-hidden className="size-[1.125rem]" />
      )}
      {busy ? 'Looking in Gmail…' : 'Find older emails'}
    </button>
  );
}

function DriveFolder({
  dealId,
  url,
  connected,
}: { dealId: string; url: string | null; connected: boolean }) {
  const { busy, save } = useSave();
  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className={`${buttonStyle(false)} flex-none px-4`}
      >
        <FolderIcon aria-hidden className="size-[1.125rem]" />
        Open the Drive folder
      </a>
    );
  }
  if (!connected) {
    return null;
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        save(() => createDealDriveFolder(dealId), {
          say: 'The folder is ready.',
        })
      }
      className={`${buttonStyle(false)} flex-none px-4`}
    >
      <FolderIcon aria-hidden className="size-[1.125rem]" />
      {busy ? 'Making it…' : 'Make a Drive folder'}
    </button>
  );
}

export function Emails({
  dealId,
  emails,
  logState,
  google,
  sellerEmail,
  solicitorEmail,
  subject,
  folderUrl,
}: EmailsProps) {
  const account = google.connected ? google.email : null;
  if (emails === null) {
    return logState === 'current' ? (
      <p className="text-base text-muted-foreground">
        The emails did not load. Try again in a minute.
      </p>
    ) : (
      <SwitchOnEmailLog state={logState} />
    );
  }
  return (
    <>
      {!google.connected && (
        <p className="mb-4 rounded-2xl border border-warn-line bg-warn-soft px-4 py-3 text-base">
          {google.broken
            ? 'Google needs you to sign in again, so no new emails are coming in. '
            : 'Gmail is not connected, so no emails come in here. '}
          <Link href="/settings/google" className="font-semibold text-link">
            Open Google settings
          </Link>
        </p>
      )}
      {emails.length > 0 ? (
        <ShowMore
          first={SHOWN_FIRST}
          what="emails"
          className="-mt-2 mb-1 divide-y"
        >
          {emails.map((e) => (
            <li key={e.id} className="py-4 first:pt-1">
              <EmailCard email={e} gmailAccount={account} />
            </li>
          ))}
        </ShowMore>
      ) : (
        <p className="text-base text-muted-foreground">
          {sellerEmail || solicitorEmail
            ? 'None yet. Emails with the seller or our solicitor land here by themselves.'
            : 'None yet. Add an email for the seller or our solicitor, and theirs land here by themselves.'}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {sellerEmail && (
          <WriteLink
            dealId={dealId}
            way="email"
            className={`${buttonStyle(false)} flex-none px-4`}
          >
            <MailIcon aria-hidden className="size-[1.125rem]" />
            Email the seller
          </WriteLink>
        )}
        {solicitorEmail && (
          <a
            href={gmailComposeUrl({ to: solicitorEmail, subject, account })}
            target="_blank"
            rel="noreferrer"
            className={`${buttonStyle(false)} flex-none px-4`}
          >
            <MailIcon aria-hidden className="size-[1.125rem]" />
            Email our solicitor
            <ArrowUpRightIcon
              aria-hidden
              className="size-4 text-muted-foreground"
            />
          </a>
        )}
        {google.connected && (sellerEmail || solicitorEmail) && (
          <FindOlder dealId={dealId} />
        )}
        <DriveFolder
          dealId={dealId}
          url={folderUrl}
          connected={google.connected}
        />
      </div>
      {google.connected && (
        <p className="mt-4 text-muted-foreground text-sm">
          Kept reads Gmail every half hour. To put any other email here, give it
          the label Kept/Log in Gmail.
        </p>
      )}
    </>
  );
}
