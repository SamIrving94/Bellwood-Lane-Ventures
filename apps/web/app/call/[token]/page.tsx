// A seller picks a time for a call, moves it, or calls it off. The link in
// our text is the key, as on /track. What it says matters more than how it
// looks (Sam, 27 Dec 2026: "manage sellers' expectations ... honesty is
// key"): a time is held, not booked, until one of us says yes.

import { AskUs, CallFrame } from '@/components/call/frame';
import { callOf, dealOfToken, loadDiary } from '@repo/calendly/calls';
import { callTimeWords, freeTimes } from '@repo/calendly/slots';
import { database } from '@repo/database';
import { greetingName } from '@repo/database/person-name';
import { CLOSED_DEAL_STATUSES } from '@repo/database/pipeline';
import { ukMobileE164 } from '@repo/sms/phone';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PickTime } from './pick-time';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your call with Kept',
  robots: 'noindex',
  referrer: 'no-referrer',
};

function WhatToExpect({ host }: { host: string }) {
  return (
    <section className="mt-10 border-stone-200 border-t pt-8">
      <h2 className="font-semibold font-serif text-[22px] text-forest">
        What to expect
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>{host} rings you. You do not need to ring us.</li>
        <li>
          It is a chat about your home and what you need. We will not give you a
          price on this call. We look round a home before we make an offer.
        </li>
        <li>
          If we go on to view it, our written offer comes within two working
          days of the viewing.
        </li>
        <li>
          We are not right for every home. If you would do better another way,
          we will say so.
        </li>
        <li>You do not have to agree to anything.</li>
      </ul>
    </section>
  );
}

export default async function CallPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const dealId = await dealOfToken(database, token);
  const deal =
    dealId &&
    (await database.deal.findUnique({
      where: { id: dealId },
      select: { status: true, sellerName: true, sellerPhone: true },
    }));
  if (!(dealId && deal)) {
    notFound();
  }
  const now = new Date();
  const [diary, call] = await Promise.all([
    loadDiary(database, dealId, now),
    callOf(database, dealId),
  ]);
  const { hostName } = diary.hours;
  const closed = CLOSED_DEAL_STATUSES.includes(deal.status);
  const picked = call && new Date(call.record.at) > now ? call.record : null;
  const times = closed ? [] : freeTimes(diary, now);
  const first = greetingName(deal.sellerName);
  const byText = ukMobileE164(deal.sellerPhone) !== null;

  if (!picked && times.length === 0) {
    return (
      <CallFrame title="There are no times to pick just now">
        <AskUs>
          Sorry about that. Reply to our text, or email us, and we will find a
          time with you:
        </AskUs>
      </CallFrame>
    );
  }
  return (
    <CallFrame
      title={
        picked
          ? 'Your call with Kept'
          : `${first ? `${first}, pick` : 'Pick'} a time for a call`
      }
    >
      <PickTime
        token={token}
        host={hostName}
        byText={byText}
        picked={
          picked && {
            when: callTimeWords(new Date(picked.at)),
            confirmed: picked.status === 'confirmed',
          }
        }
        times={times.map((t) => t.toISOString())}
      />
      <WhatToExpect host={hostName} />
    </CallFrame>
  );
}
