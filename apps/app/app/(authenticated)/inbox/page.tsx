import { loadInbox } from '@/lib/inbox-list';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { ChevronRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DidNotLoad } from '../components/did-not-load';
import { Header } from '../components/header';
import { InboxFold, InboxGroup } from './inbox-rows';

export const metadata: Metadata = {
  title: 'Inbox — Kept',
  description: 'Every text and email, one conversation per person',
};

export const dynamic = 'force-dynamic';

/** Gmail emails about a deal that the importer would not guess a card for. */
const countUnfiled = () =>
  database.dealEmail
    .count({ where: { dealId: null, removedAt: null } })
    .catch(() => 0);

/**
 * Every conversation, one row per person (lib/inbox-list.ts). The people at
 * the top are the ones waiting for an answer, the same as on Home.
 */
const InboxPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const now = new Date();
  const [needs, unfiled] = await Promise.all([loadNeedsYou(), countUnfiled()]);
  const { waiting, earlier, noReply, complete } = await loadInbox(needs, now);
  const empty = waiting.length + earlier.length + noReply.length === 0;

  return (
    <>
      <Header page="Inbox" pages={[]} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-7 px-4 pt-2 pb-8 md:py-6">
        <h1 className="font-[family-name:var(--font-fraunces)] font-medium text-3xl leading-tight tracking-tight">
          Inbox
        </h1>
        {!complete && <DidNotLoad />}
        {empty && complete && (
          <p className="rounded-2xl border bg-card p-8 text-center text-base text-muted-foreground">
            No messages yet. Texts and emails show here as they arrive.
          </p>
        )}
        <InboxGroup title="Waiting for you" rows={waiting} />
        <InboxGroup
          title={waiting.length > 0 ? 'Earlier' : 'Conversations'}
          rows={earlier}
        />
        <InboxFold title="Sent, no reply yet" rows={noReply} />
        {unfiled > 0 && (
          <Link
            href="/deals/email-log"
            className="flex min-h-14 items-center gap-3 rounded-2xl bg-secondary px-4 py-3 text-base"
          >
            <span className="flex-1">
              {unfiled === 1
                ? '1 email needs a card'
                : `${unfiled} emails need a card`}
            </span>
            <ChevronRightIcon
              aria-hidden
              className="h-5 w-5 shrink-0 text-muted-foreground"
            />
          </Link>
        )}
      </div>
    </>
  );
};

export default InboxPage;
