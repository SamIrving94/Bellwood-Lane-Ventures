import { isPhone } from '@/lib/is-phone';
import { cardStage, isClosed, nextWords } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { loadSellerDetails } from '@/lib/seller-details';
import { auth } from '@repo/auth/server';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import {
  KNOWN,
  KNOWN_GRID,
  KNOWN_LAST,
  KNOWN_MAIN,
  SAID,
} from '../../components/person/halves';
import { PersonBar } from '../../components/person/person-bar';
import { MessageBones } from '../../components/person/person-loading';
import { CallButton } from '../../components/seller/seller-buttons';
import { LateRows } from '../../components/shell/bones';
import { SellerConversation } from '../../components/thread/seller-conversation';
import { AboutPanel } from './about-panel';
import { MoreRows } from './more-rows';
import { NextCard } from './next-card';

export const metadata: Metadata = {
  title: 'Seller — Kept',
};

export const dynamic = 'force-dynamic';

/**
 * What we know about a seller: what happens next, who they are, and the deal,
 * in that order. On a computer this is the whole of a seller, with what was
 * said beside it. A phone shows one half at a time, so it is not sent the
 * other one.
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
  const phone = isPhone((await headers()).get('user-agent'));

  return (
    <div className="@container/seller flex flex-1 flex-col">
      <PersonBar
        dealId={id}
        tab="details"
        name={person.name}
        under={`${cardStage(card)} · ${card.address}`}
        action={<CallButton seller={person} main inBar />}
      />
      <div className="both:flex">
        <div className={KNOWN}>
          <div className={KNOWN_GRID}>
            <div className={KNOWN_MAIN}>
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
                letterFor={seller.letterFor}
                picked={seller.picked}
              />
              <div className={KNOWN_LAST}>
                <Suspense fallback={<LateRows rows={7} />}>
                  <MoreRows seller={seller} now={now} />
                </Suspense>
              </div>
            </div>
            <AboutPanel seller={person} about={seller.about} />
          </div>
        </div>
        {!phone && (
          <section aria-label="Messages" className={SAID}>
            <Suspense fallback={<MessageBones />}>
              <SellerConversation id={id} beside />
            </Suspense>
          </section>
        )}
      </div>
    </div>
  );
};

export default SellerPage;
