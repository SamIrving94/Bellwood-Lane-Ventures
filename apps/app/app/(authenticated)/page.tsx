import { loadOffersDue } from '@/lib/home-queries';
import { needsYouLine } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { ukGreeting } from '@/lib/uk-time';
import { auth, currentUser } from '@repo/auth/server';
import { firstName } from '@repo/push/message';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { HomeShell } from './components/home/home-shell';
import { SellerList } from './components/home/seller-list';
import { WhenYouHaveTime } from './components/home/when-you-have-time';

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
  const [user, needs, offers] = await Promise.all([
    currentUser().catch(() => null),
    loadNeedsYou(),
    loadOffersDue(now),
  ]);

  const someone = needs.items.find(
    (n) => n.kind === 'wrote' || n.kind === 'new'
  )?.card;
  const name = firstName(someone?.sellerName ?? null);
  const suggestions = [
    'Who should I call today?',
    ...(name ? [`Tell me about ${name}`] : []),
    'Leads by week',
    'Where do leads drop out?',
    'Calls this month',
  ];
  const done = needs.count === 0;

  return (
    <HomeShell
      suggestions={suggestions}
      heading={
        <>
          <p className="text-lg text-muted-foreground">
            {ukGreeting(now)}
            {user?.firstName ? `, ${user.firstName}` : ''}.
          </p>
          <h1 className="mt-0.5 font-[family-name:var(--font-fraunces)] font-medium text-4xl leading-tight tracking-tight">
            {done && !needs.complete && 'Your list did not load'}
            {done && needs.complete && 'All done'}
            {!done && needsYouLine(needs.count)}
          </h1>
        </>
      }
    >
      <SellerList needs={needs} offers={offers} now={now} />
      <Suspense fallback={null}>
        <WhenYouHaveTime
          offerQuoteIds={offers.map((o) => o.quoteId)}
          now={now}
        />
      </Suspense>
    </HomeShell>
  );
}
