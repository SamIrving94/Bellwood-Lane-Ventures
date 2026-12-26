import { readInbox } from '@/lib/inbox-list';
import { isPhone } from '@/lib/is-phone';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { cardName, threadPath } from '@/lib/seller-people';
import { auth } from '@repo/auth/server';
import { firstName } from '@repo/database/person-name';
import { MessagesSquareIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { buttonStyle } from '../components/seller/button-style';
import { Conversations } from './conversations';

export const metadata: Metadata = {
  title: 'Inbox — Kept',
  description: 'Every text and email, one conversation per person',
};

export const dynamic = 'force-dynamic';

/** Beside the list, until somebody is picked. Home's first is first here. */
async function NothingOpen() {
  const [{ items }, { waiting, others, earlier, noReply, complete }] =
    await Promise.all([loadNeedsYou(), readInbox()]);
  const seller = items.find((n) => n.kind === 'wrote')?.card;
  const next = seller
    ? { href: threadPath(seller.id), name: cardName(seller) }
    : (waiting[0] ?? others[0]);
  const nobody =
    complete &&
    [waiting, others, earlier, noReply].every((rows) => rows.length === 0);
  return (
    <div className="split:flex hidden h-full flex-col items-center justify-center gap-5 px-8 pb-16 text-center">
      <MessagesSquareIcon
        aria-hidden
        strokeWidth={1.25}
        className="size-12 text-muted-foreground/60"
      />
      <div>
        <p className="font-serif text-2xl">
          {nobody ? 'Nothing to read yet' : 'Pick a conversation'}
        </p>
        <p className="mt-1 text-base text-muted-foreground">
          {nobody
            ? 'What people write to us opens here.'
            : 'It opens here, and the list stays beside it.'}
        </p>
      </div>
      {next && (
        <Link
          href={next.href}
          className={`${buttonStyle(true)} flex-none px-6`}
        >
          Start with {firstName(next.name) ?? 'the first'}
        </Link>
      )}
    </div>
  );
}

const InboxPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  return isPhone((await headers()).get('user-agent')) ? (
    <Conversations />
  ) : (
    <NothingOpen />
  );
};

export default InboxPage;
