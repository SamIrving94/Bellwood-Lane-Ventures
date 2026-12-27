import { type EmailCardData, gmailThreadUrl } from '@/lib/deal-email-view';
import { ukWhen } from '@/lib/uk-time';
import { together } from '@/lib/words';
import { ChevronDownIcon, PaperclipIcon } from 'lucide-react';

const PARTY: Record<string, string> = {
  vendor: 'the seller',
  solicitor: 'our solicitor',
  agent: 'an agent',
  investor: 'an investor',
};

const SPACES = /\s+/g;
const OPENING = 240;

/** First lines of an email, for when there is no summary to show. */
function opening(text: string): string {
  const flat = text.replace(SPACES, ' ').trim();
  return flat.length > OPENING ? `${flat.slice(0, OPENING)}…` : flat;
}

const FOLD =
  'flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 font-semibold text-sm text-link [&::-webkit-details-marker]:hidden';

/**
 * One email from Gmail. What it says first, in a line or two; all of it one
 * tap away. Files stay in Gmail, so the way to one is "Open in Gmail".
 */
export function EmailCard({
  email,
  gmailAccount,
}: {
  email: EmailCardData;
  /**
   * The main Kept mailbox. "Open in Gmail" uses the email's own mailbox
   * when it has one, so Gmail opens in the account that holds it.
   */
  gmailAccount: string | null;
}) {
  const newPart = email.replyText ?? email.bodyText;
  const older = email.bodyText.startsWith(newPart)
    ? email.bodyText.slice(newPart.length).trim()
    : email.bodyText;
  const from = email.fromName ?? email.fromEmail;
  const who =
    email.direction === 'outbound'
      ? `${from}, for us`
      : [from, email.party && PARTY[email.party]].filter(Boolean).join(', ');
  return (
    <article className="min-w-0 text-base leading-normal">
      <p className="text-muted-foreground text-sm">
        From {who} · {together(ukWhen(new Date(email.sentAt)))}
      </p>
      <h3 className="font-semibold [overflow-wrap:anywhere]">
        {email.subject || 'No subject'}
      </h3>
      {email.waitingOnUs && (
        <p className="font-medium text-warn-ink">They are waiting for us.</p>
      )}
      <p className="mt-0.5 [overflow-wrap:anywhere]">
        {email.summary ?? opening(newPart)}
      </p>
      {email.nextStep && (
        <p className="mt-1">
          <strong className="font-semibold">Next:</strong> {email.nextStep}
        </p>
      )}
      {email.attachments.length > 0 && (
        <p className="mt-1.5 flex items-start gap-2 text-muted-foreground text-sm">
          <PaperclipIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {email.attachments.map((a) => a.filename).join(', ')}
          </span>
        </p>
      )}
      <details data-fold className="group/email">
        <summary className={FOLD}>
          Read it all
          <ChevronDownIcon
            aria-hidden
            className="size-4 transition-transform group-open/email:rotate-180"
          />
        </summary>
        <div className="rounded-xl bg-secondary/60 px-4 py-3">
          <p className="mb-2 text-muted-foreground text-sm [overflow-wrap:anywhere]">
            To {email.toEmails.join(', ') || 'nobody'}
            {email.ccEmails.length > 0 &&
              `, with a copy to ${email.ccEmails.join(', ')}`}
          </p>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
            {newPart}
          </p>
          {older && (
            <details data-fold>
              <summary className={FOLD}>The emails before it</summary>
              <p className="whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
                {older}
              </p>
            </details>
          )}
          <a
            className={FOLD}
            href={gmailThreadUrl(
              email.gmailThreadId,
              email.mailbox ?? gmailAccount
            )}
            rel="noreferrer"
            target="_blank"
          >
            Open in Gmail
            {email.attachments.length > 0 && ' for the files'}
          </a>
        </div>
      </details>
    </article>
  );
}
