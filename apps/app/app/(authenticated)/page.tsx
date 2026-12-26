import { loadOffersDue, noSellerYet } from '@/lib/home-queries';
import { countDoneToday, loadNeedsYou } from '@/lib/needs-you-queries';
import { ukGreeting } from '@/lib/uk-time';
import { auth, currentUser } from '@repo/auth/server';
import { firstName } from '@repo/database/person-name';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { ComingUp } from './components/home/coming-up';
import { HomeShell } from './components/home/home-shell';
import { SellerList } from './components/home/seller-list';
import {
  WaitingForLater,
  WhenYouHaveTime,
} from './components/home/when-you-have-time';

export const metadata: Metadata = {
  title: 'Home — Kept',
  description: 'Who needs you now, and a box to ask anything.',
};

export const dynamic = 'force-dynamic';

/**
 * Home. "Ask Kept" and "Today" joined into one screen (founder, 24 Dec
 * 2026): the Ask box, then one list of the sellers who need a person now.
 * The number here, the red badge and the list are the same count, and
 * dealing with a seller takes them off all three (docs/PHONE-APP.md).
 */
export default async function HomePage() {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const now = new Date();
  const [user, needs, offers, doneToday] = await Promise.all([
    currentUser().catch(() => null),
    loadNeedsYou(),
    loadOffersDue(now),
    countDoneToday(now),
  ]);
  const firstDay =
    needs.complete &&
    needs.count + needs.booked.length === 0 &&
    (await noSellerYet());

  const someone = needs.items.find(
    (n) => n.kind === 'wrote' || n.kind === 'new'
  )?.card;
  const name = firstName(someone?.sellerName ?? null);
  const suggestions = [
    'Who should I call today?',
    ...(name ? [`Tell me about ${name}`] : []),
    'New sellers by week',
    'Where do we lose sellers?',
    'Calls this month',
  ];

  return (
    <HomeShell
      greeting={`${ukGreeting(now)}${user?.firstName ? `, ${user.firstName}` : ''}.`}
      state={needs.complete ? (firstDay ? 'first-day' : 'ready') : 'broken'}
      doneToday={doneToday}
      suggestions={suggestions}
      side={
        <>
          <ComingUp booked={needs.booked} now={now} />
          <Suspense fallback={<WaitingForLater />}>
            <WhenYouHaveTime
              offerQuoteIds={offers.map((o) => o.quoteId)}
              now={now}
            />
          </Suspense>
        </>
      }
    >
      <SellerList needs={needs} offers={offers} firstDay={firstDay} now={now} />
    </HomeShell>
  );
}
