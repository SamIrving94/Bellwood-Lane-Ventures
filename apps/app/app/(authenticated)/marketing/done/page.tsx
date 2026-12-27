import { POST_TYPES } from '@/lib/todo-links';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DRAFT_FIELDS, toDraftItems } from '../../components/draft-items';
import { DraftRows } from '../../components/draft-row';
import { Nothing } from '../../components/nothing';
import { MarketingPage } from '../frame';

export const metadata: Metadata = {
  title: 'Posts you have used — Kept',
  description: 'What has been posted, with its words to use again.',
};

export const dynamic = 'force-dynamic';

const LIMIT = 60;

const DonePage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const rows = await database.founderAction.findMany({
    where: { type: { in: POST_TYPES }, status: 'completed' },
    orderBy: { resolvedAt: 'desc' },
    take: LIMIT,
    select: DRAFT_FIELDS,
  });
  return (
    <MarketingPage now="done">
      <DraftRows
        here="completed"
        items={toDraftItems(rows, new Date())}
        empty={
          <Nothing
            title="Nothing here yet."
            hint="Once you tick something off as posted, its words are kept here to use again."
          />
        }
      />
    </MarketingPage>
  );
};

export default DonePage;
