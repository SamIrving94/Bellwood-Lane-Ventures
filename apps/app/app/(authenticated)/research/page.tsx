import { signedInOnly } from '@/lib/signed-in';
import { getAccountCredits } from '@repo/property-data';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Page } from '../components/page-frame';
import { Research } from './research';

export const metadata: Metadata = {
  title: 'Research — Kept',
};

export const dynamic = 'force-dynamic';

/** What PropertyData charges for one question, out of the month's searches. */
const COST = 10;

const Left = async () => {
  const credits = await getAccountCredits().catch(() => null);
  const left = credits?.result?.credits_remaining;
  return (
    typeof left === 'number' && (
      <>
        {' '}
        {left >= COST
          ? `There are ${left.toLocaleString('en-GB')} left this month.`
          : 'They are used up for this month.'}
      </>
    )
  );
};

/** Questions about an area, answered by PropertyData's own assistant. */
const ResearchPage = async () => {
  await signedInOnly();
  return (
    <Page
      title="Research"
      intro="Ask about any area in the UK: prices, agents, flood risk, planning."
      width="text"
    >
      <Research />
      <p className="text-muted-foreground text-sm">
        The answers come from PropertyData, so check anything you will rely on.
        Each question uses {COST} of our searches.
        <Suspense fallback={null}>
          <Left />
        </Suspense>
      </p>
    </Page>
  );
};

export default ResearchPage;
