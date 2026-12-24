import { sendToNumber } from '@/app/actions/inbox/send';
import { type NeedCard, cardStage } from '@/lib/needs-you';
import { NEED_CARD, cardFinder, toNeedCard } from '@/lib/needs-you-queries';
import {
  cardName,
  dialable,
  readablePhone,
  threadPath,
} from '@/lib/seller-people';
import { readTexts } from '@/lib/seller-thread';
import { textMessage, threadDays } from '@/lib/seller-thread-items';
import { loadStaffNames } from '@/lib/staff-names';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { ADDRESS_NOT_GIVEN } from '@repo/database/pipeline';
import { type SmsFacts, phoneKey, smsConfigured } from '@repo/sms';
import { PhoneIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Header } from '../../../components/header';
import { buttonStyle } from '../../../components/seller/button-style';
import { Composer } from '../../../components/thread/composer';
import { ThreadFrame } from '../../../components/thread/thread-frame';
import { type SellerOption, WhoseIsThis } from './whose-is-this';

export const metadata: Metadata = {
  title: 'Unknown number — Kept',
};

export const dynamic = 'force-dynamic';

/** Newest first. Past this, their card is too old to be the one. */
const MOST_CARDS = 1000;

/** A seller to pick from, with enough to tell two of them apart. */
function option(card: NeedCard): SellerOption {
  const where =
    card.address === ADDRESS_NOT_GIVEN
      ? 'no address yet'
      : [card.address, card.postcode].filter(Boolean).join(', ');
  return {
    id: card.id,
    name: cardName(card),
    under: `${cardStage(card)} · ${where}`,
  };
}

/**
 * Texts from a number that is on no card. Read them, answer them, and say
 * whose they are; after that they live in that seller's thread.
 */
const UnknownNumberPage = async ({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const { threadId } = await params;
  const thread = await database.smsThread.findUnique({
    where: { id: threadId },
    select: {
      id: true,
      phone: true,
      dealId: true,
      mode: true,
      facts: true,
      optedOutAt: true,
    },
  });
  if (!thread) {
    notFound();
  }
  const deals = await database.deal.findMany({
    orderBy: { updatedAt: 'desc' },
    take: MOST_CARDS,
    select: NEED_CARD,
  });
  // Somebody may have filed it, or added the number to a card, since.
  const cards = deals.map(toNeedCard);
  const theirs = cardFinder(cards)(thread.dealId, phoneKey(thread.phone));
  if (theirs) {
    redirect(threadPath(theirs.id));
  }

  const now = new Date();
  const texts = await readTexts([threadId]);
  const names = {
    seller: null,
    sellerEmail: null,
    staff: await loadStaffNames(texts.map((t) => t.userId)),
  };
  const phone = readablePhone(thread.phone);
  const dial = dialable(thread.phone);
  // What they told the text assistant, before anyone knew whose number it was.
  const facts = (thread.facts ?? {}) as SmsFacts;
  const told = [facts.fullName, facts.address, facts.reason]
    .filter(Boolean)
    .join('. ');
  const stopped = thread.optedOutAt !== null;

  return (
    <>
      <div className="hidden md:block">
        <Header pages={[{ title: 'Inbox', url: '/inbox' }]} page={phone} />
      </div>
      <ThreadFrame
        name={phone}
        under="Not on any card yet"
        action={
          dial && (
            <a href={`tel:${dial}`} className={buttonStyle(false)}>
              <PhoneIcon aria-hidden className="h-[18px] w-[18px] shrink-0" />
              Call
            </a>
          )
        }
        days={threadDays(
          texts.map((t) => textMessage(t, names)),
          now
        )}
        after={
          <>
            {told && (
              <p className="rounded-xl bg-secondary px-4 py-3 text-[15px]">
                <b>They told us:</b> {told}
              </p>
            )}
            <WhoseIsThis
              threadId={threadId}
              theirName={facts.fullName ?? null}
              sellers={cards.map(option)}
            />
          </>
        }
      >
        <Composer
          key={threadId}
          name="them"
          ways={stopped || !smsConfigured() ? [] : ['text']}
          start="text"
          count={texts.length}
          send={sendToNumber.bind(null, threadId)}
          notice={
            stopped
              ? 'They said STOP, so no more texts.'
              : thread.mode === 'assistant'
                ? 'Kept is answering their texts by itself. It stops when you write.'
                : null
          }
        />
      </ThreadFrame>
    </>
  );
};

export default UnknownNumberPage;
