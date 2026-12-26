import { loadBoard } from '@/lib/board-queries';
import { needsYouLine } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { auth } from '@repo/auth/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { Page, Panel } from '../components/page-frame';
import { RowBones } from '../components/shell/bones';
import { Tabs } from '../components/tabs';
import { AddSeller } from './components/add-seller';
import { Board } from './components/board';
import { BoardBones } from './components/board-bones';
import { PipelineNumbers } from './components/numbers';
import { LostAndDone, NotNow } from './components/off-board';
import { PIPELINE_TABS, type PipelineTab } from './tabs';

export const metadata: Metadata = {
  title: 'Pipeline — Kept',
  description: 'Every seller, from first enquiry to completion.',
};

export const dynamic = 'force-dynamic';

/** How many need somebody now, and the way to them. */
async function HowMany() {
  const { count, booked } = await loadNeedsYou();
  return (
    <p className="animate-appear">
      {count > 0 ? (
        <Link
          href="/"
          className="font-semibold text-link underline-offset-4 hover:underline"
        >
          {needsYouLine(count)}
        </Link>
      ) : (
        'Nobody is waiting on you'
      )}
      {booked.length > 0 && (
        <>
          , and{' '}
          <Link
            href="/coming-up"
            className="font-semibold text-link underline-offset-4 hover:underline"
          >
            {booked.length} {booked.length === 1 ? 'is' : 'are'} booked
          </Link>
        </>
      )}
      .
      <span className="mouse:board:inline hidden">
        {' '}
        Drag a card to move it.
      </span>
    </p>
  );
}

const INTRO: Record<PipelineTab, React.ReactNode> = {
  deals: (
    <Suspense fallback={<p>&nbsp;</p>}>
      <HowMany />
    </Suspense>
  ),
  notnow: 'Not ready yet. Each one comes back to your list on its day.',
  archive: 'How each one ended, newest first.',
  numbers: 'Counted from what you tap. A call that is not logged is not here.',
};

async function Open() {
  const cards = await loadBoard();
  if (cards.length === 0) {
    return (
      <Panel className="flex flex-col gap-1 px-5 py-8 text-center">
        <p className="font-semibold text-lg">No sellers yet.</p>
        <p className="mx-auto max-w-md text-base text-muted-foreground">
          Enquiries from the website and Facebook land here by themselves. You
          can also add one by hand.
        </p>
      </Panel>
    );
  }
  return <Board cards={cards} />;
}

// One pipeline (Dec 2026): every enquiry lands here. Scouted prospects live
// on /leads (Scout) until somebody moves them in.
const PipelinePage = async ({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; add?: string }>;
}) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const { tab: asked, add } = await searchParams;
  // Old links to the Leads tab go to Scout, where scouted leads live now.
  if (asked === 'leads') {
    redirect('/leads');
  }
  const tab = PIPELINE_TABS.find((t) => t.key === asked)?.key ?? 'deals';
  const open = tab === 'deals';
  const tabs = { label: 'Pipeline', tabs: PIPELINE_TABS, now: tab };

  return (
    <Page
      title="Pipeline"
      width={open ? 'full' : 'normal'}
      fill={open}
      intro={INTRO[tab]}
      actions={
        <>
          <Tabs
            {...tabs}
            className="mr-1 hidden self-end md:flex lg:mr-3 lg:gap-6"
          />
          <AddSeller start={add === '1'} />
        </>
      }
    >
      <Tabs {...tabs} className="-mt-2 border-b md:hidden" />
      <Suspense key={tab} fallback={open ? <BoardBones /> : <RowBones />}>
        {open && <Open />}
        {tab === 'notnow' && <NotNow />}
        {tab === 'archive' && <LostAndDone />}
        {tab === 'numbers' && <PipelineNumbers />}
      </Suspense>
    </Page>
  );
};

export default PipelinePage;
