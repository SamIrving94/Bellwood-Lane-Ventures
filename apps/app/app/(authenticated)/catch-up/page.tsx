import { cardStage, isQuiet } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { loadAbout, loadSellerCards } from '@/lib/seller-cards';
import { auth } from '@repo/auth/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CatchUp } from './catch-up';

export const metadata: Metadata = {
  title: 'Catch up — Kept',
  description: 'Sellers who went quiet, one at a time.',
};

export const dynamic = 'force-dynamic';

/**
 * The quiet end of the list on Home, one seller at a time. Made for the
 * first day back after Christmas, when Sam and Ant clear the old leads
 * together (founder, 24 Dec 2026), and for any week the list gets away.
 * A person decides on every one: nothing here closes a seller by itself.
 */
const CatchUpPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const needs = await loadNeedsYou();
  const quiet = needs.items.filter(isQuiet);
  const stages = new Map(quiet.map((n) => [n.card.id, cardStage(n.card)]));
  const [cards, about] = await Promise.all([
    loadSellerCards(quiet),
    loadAbout(quiet.map((n) => n.card.id)),
  ]);
  return (
    <CatchUp
      complete={needs.complete}
      sellers={cards.map((c) => ({
        ...c,
        stage: stages.get(c.dealId) ?? '',
        about: about.get(c.dealId) ?? null,
      }))}
    />
  );
};

export default CatchUpPage;
