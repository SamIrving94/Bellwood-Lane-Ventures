import { restoreOfferVersion } from '@/app/actions/offer-config/manage';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { DEFAULT_OFFER_CONFIG, mergeOfferConfig } from '@repo/valuation';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Page } from '../../components/page-frame';
import { Versions } from '../../components/versions';
import { OfferNumbers } from './offer-numbers';

export const metadata: Metadata = {
  title: 'How an offer is worked out — Kept',
  description: 'How far under its value we buy, and the lines we never cross',
};

export const dynamic = 'force-dynamic';

const HISTORY = 20;

const OfferConfigPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [versions, inUse] = await Promise.all([
    database.evalConfig.findMany({
      where: { evalType: 'avm_confidence' },
      orderBy: { version: 'desc' },
      take: HISTORY,
      select: { version: true, description: true, createdAt: true },
    }),
    // The newest one that was switched on is the one offers are made with.
    database.evalConfig.findFirst({
      where: { evalType: 'avm_confidence', activatedAt: { not: null } },
      orderBy: { version: 'desc' },
      select: { version: true, config: true },
    }),
  ]);
  return (
    <Page
      title="How an offer is worked out"
      intro="How far under its value we buy a home, and the lines we never cross. A change counts from the next offer. Offers already made stay as they are."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-6"
    >
      <OfferNumbers
        now={inUse ? mergeOfferConfig(inUse.config) : DEFAULT_OFFER_CONFIG}
        first={DEFAULT_OFFER_CONFIG}
      />
      <Versions
        versions={versions}
        inUse={inUse?.version ?? null}
        onRestore={restoreOfferVersion}
      />
    </Page>
  );
};

export default OfferConfigPage;
