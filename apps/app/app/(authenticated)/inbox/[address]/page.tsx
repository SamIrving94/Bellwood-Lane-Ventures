import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { bareAddress } from '@repo/email/addresses';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Header } from '../../components/header';
import {
  Conversation,
  type ConversationPerson,
  PersonBar,
  PersonDetails,
} from './conversation';
import { ReplyForm } from './reply-form';

export const metadata: Metadata = {
  title: 'Conversation — Kept',
};

/** Who this is, from the card or quote their emails are linked to. */
async function loadPerson(
  address: string,
  links: { dealId: string | null; quoteRequestId: string | null }
): Promise<ConversationPerson> {
  const quote = links.quoteRequestId
    ? await database.quoteRequest.findUnique({
        where: { id: links.quoteRequestId },
        select: {
          contactName: true,
          address: true,
          postcode: true,
          dealLink: { select: { dealId: true } },
        },
      })
    : null;
  // An email logged before the card existed knows only its quote.
  const dealId = links.dealId ?? quote?.dealLink?.dealId ?? null;
  const deal = dealId
    ? await database.deal.findUnique({
        where: { id: dealId },
        select: { sellerName: true, address: true, postcode: true },
      })
    : null;
  const home = deal ?? quote;
  return {
    address,
    name: deal?.sellerName?.trim() || quote?.contactName.trim() || null,
    property: home ? propertyLine(home.address, home.postcode) : null,
    dealId: deal ? dealId : null,
    quoteRequestId: quote ? links.quoteRequestId : null,
  };
}

const propertyLine = (address: string, postcode: string) =>
  address.toUpperCase().includes(postcode.toUpperCase())
    ? address
    : `${address}, ${postcode}`;

const ThreadPage = async ({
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

  const messages = await database.emailMessage.findMany({
    where: { counterparty: address },
    orderBy: { createdAt: 'asc' },
  });
  if (messages.length === 0) {
    notFound();
  }

  // Opening the conversation is reading it.
  await database.emailMessage.updateMany({
    where: { counterparty: address, direction: 'inbound', readAt: null },
    data: { readAt: new Date() },
  });

  const newestFirst = [...messages].reverse();
  const person = await loadPerson(address, {
    dealId: newestFirst.find((m) => m.dealId)?.dealId ?? null,
    quoteRequestId:
      newestFirst.find((m) => m.quoteRequestId)?.quoteRequestId ?? null,
  });

  return (
    <>
      <Header
        page={person.name ?? address}
        pages={[{ title: 'Inbox', url: '/inbox' }]}
      />
      <PersonBar person={person} />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <PersonDetails person={person} />
        <Conversation messages={messages} />
      </div>
      <ReplyForm
        address={address}
        messageCount={messages.length}
        name={person.name}
      />
    </>
  );
};

export default ThreadPage;
