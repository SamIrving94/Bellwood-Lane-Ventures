import { readInbox } from '@/lib/inbox-list';
import { database } from '@repo/database';
import { ChevronRightIcon, MailQuestionIcon } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { DidNotLoad } from '../components/did-not-load';
import { FoldRow } from '../components/fold-row';
import { Page, Panel, Section } from '../components/page-frame';
import { IntroBones, LateRows } from '../components/shell/bones';
import { InboxRows } from './inbox-rows';

/** Gmail emails about a deal that the importer would not guess a card for. */
const countUnfiled = () =>
  database.dealEmail
    .count({ where: { dealId: null, removedAt: null } })
    .catch(() => 0);

async function HowManyWait() {
  const { waiting, others, complete } = await readInbox();
  if (waiting.length === 0 && !complete) {
    return <p>&nbsp;</p>;
  }
  if (waiting.length === 0 && others.length > 0) {
    return (
      <p>
        No seller is waiting.{' '}
        {others.length === 1
          ? '1 new email from somebody else.'
          : `${others.length} new emails from other people.`}
      </p>
    );
  }
  if (waiting.length === 0) {
    return <p>Nobody is waiting for an answer.</p>;
  }
  return (
    <p>
      <strong className="font-semibold text-link">
        {waiting.length === 1
          ? '1 person is waiting'
          : `${waiting.length} people are waiting`}
      </strong>{' '}
      for an answer.
    </p>
  );
}

async function Lists() {
  const [{ waiting, others, earlier, noReply, complete }, unfiled] =
    await Promise.all([readInbox(), countUnfiled()]);
  const fresh = waiting.length + others.length;
  const empty = fresh + earlier.length + noReply.length === 0;
  return (
    <>
      {!complete && <DidNotLoad />}
      {empty && complete && (
        <Panel className="px-5 py-8 text-center">
          <p className="font-semibold text-lg">No messages yet.</p>
          <p className="mt-1 text-base text-muted-foreground">
            Texts and emails show here as they arrive.
          </p>
        </Panel>
      )}
      {waiting.length > 0 && (
        <InboxRows label="Waiting for an answer" rows={waiting} />
      )}
      {others.length > 0 && (
        <Section title="New from other people">
          <InboxRows label="New from other people" rows={others} />
        </Section>
      )}
      {earlier.length > 0 &&
        (fresh > 0 ? (
          <Section title="Earlier">
            <InboxRows label="Earlier" rows={earlier} />
          </Section>
        ) : (
          <InboxRows label="Conversations" rows={earlier} />
        ))}
      {(noReply.length > 0 || unfiled > 0) && (
        <Panel flush>
          {noReply.length > 0 && (
            <FoldRow
              title="No reply yet"
              status={`${noReply.length} we wrote to last`}
            >
              <InboxRows label="No reply yet" rows={noReply} inFold />
            </FoldRow>
          )}
          {unfiled > 0 && (
            <Link
              href="/deals/email-log"
              className="flex min-h-[4.25rem] items-center gap-4 border-t px-5 py-3 outline-offset-[-3px] first:border-t-0 hover:bg-accent/50 active:bg-accent"
            >
              <MailQuestionIcon
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-base leading-snug">
                  {unfiled === 1
                    ? '1 email is on no card'
                    : `${unfiled} emails are on no card`}
                </span>
                <span className="block text-muted-foreground text-sm leading-snug">
                  Say which seller each is about
                </span>
              </span>
              <ChevronRightIcon
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground"
              />
            </Link>
          )}
        </Panel>
      )}
    </>
  );
}

/** Every conversation: the whole page on a phone, the left side otherwise. */
export function Conversations() {
  return (
    <Page
      title="Inbox"
      width="text"
      intro={
        <Suspense fallback={<IntroBones lines={[1, 1]} />}>
          <HowManyWait />
        </Suspense>
      }
    >
      <Suspense fallback={<LateRows rows={8} />}>
        <Lists />
      </Suspense>
    </Page>
  );
}
