import { sendToAddress } from '@/app/actions/inbox/send';
import { readAppEmails, sellerWithEmail } from '@/lib/seller-thread';
import { appEmail, ourLatest, threadDays } from '@/lib/seller-thread-items';
import { loadStaffNames } from '@/lib/staff-names';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { firstName } from '@repo/database/person-name';
import { bareAddress } from '@repo/email/addresses';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PersonBar } from '../../components/person/person-bar';
import { buttonStyle } from '../../components/seller/button-style';
import { Composer } from '../../components/thread/composer';
import type { Sending } from '../../components/thread/outgoing';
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

  const path = `/inbox/${encodeURIComponent(address)}`;
  const sending: Sending = {
    path,
    landed: ourLatest(items),
    send: sendToAddress.bind(null, address),
  };

  return (
    <ThreadFrame
      bar={
        <PersonBar
          name={name}
          under={quote?.firmName ?? (name === address ? null : address)}
          action={
            quote && (
              <Link href={`/quotes/${quote.id}`} className={buttonStyle(false)}>
                Enquiry
              </Link>
            )
          }
        />
      }
      days={threadDays(items, now)}
      sending={sending}
    >
      <Composer
        key={address}
        sending={sending}
        name={firstName(quote?.contactName) ?? 'them'}
        ways={['email']}
        start="email"
        emailTo={address}
      />
    </ThreadFrame>
  );
};

export default AddressThreadPage;
