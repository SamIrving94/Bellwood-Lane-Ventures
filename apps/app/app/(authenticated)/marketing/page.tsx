import { POST_TYPES } from '@/lib/todo-links';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DRAFT_FIELDS, toDraftItems } from '../components/draft-items';
import { DraftRows } from '../components/draft-row';
import { Nothing } from '../components/nothing';
import { OpenLinkedRow } from '../components/open-linked-row';
import { MarketingPage } from './frame';

export const metadata: Metadata = {
  title: 'Marketing — Kept',
  description: 'Posts and adverts the app has written, to copy and use.',
};

export const dynamic = 'force-dynamic';

/** Plenty for one sitting. The rest come up as these are ticked off. */
const LIMIT = 60;

const ToPostPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const rows = await database.founderAction.findMany({
    where: {
      type: { in: POST_TYPES },
      status: { in: ['pending', 'in_progress'] },
    },
    orderBy: { createdAt: 'desc' },
    take: LIMIT,
    select: DRAFT_FIELDS,
  });
  return (
    <MarketingPage now="post">
      <OpenLinkedRow gone="That one is already done." />
      <DraftRows
        items={toDraftItems(rows, new Date())}
        empty={
          <Nothing
            title="Nothing to post."
            hint="The app writes new LinkedIn ideas every Sunday evening, and new adverts on the 1st of each month."
          />
        }
      />
    </MarketingPage>
  );
};

export default ToPostPage;
