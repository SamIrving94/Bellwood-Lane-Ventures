import { cardStage, isClosed, nextWords } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { loadSellerDetails } from '@/lib/seller-details';
import { auth } from '@repo/auth/server';
import { cn } from '@repo/design-system/lib/utils';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { MARGINS, WIDTHS } from '../../components/page-widths';
import { PersonBar } from '../../components/person/person-bar';
import { CallButton } from '../../components/seller/seller-buttons';
import { RowBones } from '../../components/shell/bones';
import { AboutPanel } from './about-panel';
import { MoreRows } from './more-rows';
import { NextCard } from './next-card';

export const metadata: Metadata = {
  title: 'Details — Kept',
};

export const dynamic = 'force-dynamic';

/**
 * A seller's other half: what happens next, who they are, and the deal. In
 * that order on a phone. A computer has room for who they are at the side.
 */
const SellerPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const { id } = await params;
  const now = new Date();
  const needs = await loadNeedsYou();
  const need = needs.items.find((n) => n.card.id === id) ?? null;
  const seller = await loadSellerDetails(id, need, now);
  if (!seller) {
    notFound();
  }
  const { card, person } = seller;

  return (
    <>
      <PersonBar
        dealId={id}
        tab="details"
        name={person.name}
        under={`${cardStage(card)} · ${card.address}`}
        action={<CallButton seller={person} main inBar />}
      />
      <div
        className={cn(
          MARGINS,
          WIDTHS.normal,
          'grid gap-4 pt-4 pb-10 md:pt-6 md:pb-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6'
        )}
      >
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <NextCard
            seller={person}
            status={card.status}
            parked={card.parked}
            closed={isClosed(card)}
            need={need && { kind: need.kind, by: need.by }}
            next={nextWords(card, need, now)}
            booked={card.nextStepAt !== null}
            lostReason={seller.lostReason}
            tries={seller.tries}
          />
          <div className="order-last lg:order-none">
            <Suspense fallback={<RowBones rows={7} />}>
              <MoreRows seller={seller} now={now} />
            </Suspense>
          </div>
        </div>
        <AboutPanel seller={person} about={seller.about} />
      </div>
    </>
  );
};

export default SellerPage;
