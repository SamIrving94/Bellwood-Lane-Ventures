import { sendToAddress } from '@/app/actions/inbox/send';
import { readAppEmails, sellerWithEmail } from '@/lib/seller-thread';
import { appEmail, threadDays } from '@/lib/seller-thread-items';
import { loadStaffNames } from '@/lib/staff-names';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { bareAddress } from '@repo/email/addresses';
import { firstName } from '@repo/push/message';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '../../components/header';
import { Composer } from '../../components/thread/composer';
import { ThreadFrame } from '../../components/thread/thread-frame';

export const metadata: Metadata = {
  title: 'Emails — Kept',
};

export const dynamic = 'force-dynamic';

/**
 * Emails with somebody who is not a seller on a card: an agent, a solicitor,
 * an investor. A seller's address goes to their one thread instead, where
 * their texts and calls are too.
 */
const AddressThreadPage = async ({
  params,
}: {
  params: Promise<{ address: string }>;
}) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const { address: raw } = await params;
  const address = bareAddress(decodeURIComponent(raw));
  if (!address) {
    notFound();
  }
  const seller = await sellerWithEmail(address);
  if (seller) {
    redirect(`/inbox/seller/${seller}`);
  }
  const now = new Date();
  const [emails, quote] = await Promise.all([
    readAppEmails(address),
    database.quoteRequest.findFirst({
      where: { contactEmail: { equals: address, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, contactName: true, firmName: true },
    }),
  ]);
  if (emails.length === 0) {
    notFound();
  }
  // Opening the conversation is reading it.
  await database.emailMessage
    .updateMany({
      where: { counterparty: address, direction: 'inbound', readAt: null },
      data: { readAt: now },
    })
    .catch(() => undefined);

  const name = quote?.contactName.trim() || address;
  const names = {
    seller: firstName(quote?.contactName) ?? name,
    sellerEmail: address,
    staff: await loadStaffNames(emails.map((e) => e.sentBy)),
  };
  const items = emails.map((e) => appEmail(e, names));

  return (
    <>
      <div className="hidden md:block">
        <Header pages={[{ title: 'Inbox', url: '/inbox' }]} page={name} />
      </div>
      <ThreadFrame
        name={name}
        under={quote?.firmName ?? (name === address ? null : address)}
        intro={
          quote && (
            <Link
              href={`/quotes/${quote.id}`}
              className="self-center text-[15px] text-primary underline underline-offset-4"
            >
              Open their enquiry
            </Link>
          )
        }
        days={threadDays(items, now)}
      >
        <Composer
          key={address}
          name={firstName(quote?.contactName) ?? 'them'}
          ways={['email']}
          start="email"
          count={items.length}
          send={sendToAddress.bind(null, address)}
          emailTo={address}
        />
      </ThreadFrame>
    </>
  );
};

export default AddressThreadPage;
