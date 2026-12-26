import { NEED_CARD, toNeedCard } from '@/lib/needs-you-queries';
import { loadPeople } from '@/lib/seller-cards';
import { detailsPath } from '@/lib/seller-people';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Page } from '../../../components/page-frame';
import { PackEditor } from './pack-editor';

export const metadata: Metadata = {
  title: 'Investor pack — Kept',
};

export const dynamic = 'force-dynamic';

/** One home, written up for our investors at a fixed price. */
export default async function PackPage({
  params,
}: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const { id } = await params;
  const now = new Date();
  const [deal, recipients] = await Promise.all([
    database.deal.findUnique({
      where: { id },
      select: {
        ...NEED_CARD,
        ourOfferPence: true,
        askingPricePence: true,
        estimatedMarketValuePence: true,
        investorPack: true,
        viewings: {
          orderBy: { createdAt: 'desc' },
          select: { photos: true, refurbEstimatePence: true },
        },
      },
    }),
    // Who it would go to: every investor link in use that has an email.
    database.investorAccessToken.count({
      where: { revoked: false, email: { not: null } },
    }),
  ]);
  if (!deal) {
    notFound();
  }
  const card = toNeedCard(deal);
  const person = (await loadPeople([card], () => false, now)).people.get(id);
  return (
    <Page
      title="Investor pack"
      intro={`${deal.address}. Investors never see what we pay the seller, or our fee.`}
      back={{ title: person?.name ?? 'Details', url: detailsPath(id) }}
      width="text"
    >
      <PackEditor
        dealId={id}
        pack={deal.investorPack}
        start={{
          sellerPricePence: deal.ourOfferPence ?? deal.askingPricePence,
          marketValuePence: deal.estimatedMarketValuePence,
          refurbEstimatePence:
            deal.viewings.find((v) => v.refurbEstimatePence !== null)
              ?.refurbEstimatePence ?? null,
        }}
        viewingPhotos={deal.viewings.flatMap((v) => v.photos)}
        recipients={recipients}
      />
    </Page>
  );
}
