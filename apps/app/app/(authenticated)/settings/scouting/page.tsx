import {
  SCOUT_RUN_WHERE,
  SCOUT_STARTED_KEY,
  stillLooking,
} from '@/lib/scout-runs';
import { ukOn } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { type Prisma, database } from '@repo/database';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Page } from '../../components/page-frame';
import { Areas } from './areas';
import { getAreaLeadStats, getAreas } from './areas-actions';

export const metadata: Metadata = {
  title: 'Where the scout looks — Kept',
  description: 'The towns and postcodes where you buy',
};

export const dynamic = 'force-dynamic';

/** "Last out yesterday at 10am. It found 12 new homes." */
const lastRunWords = (
  run: { createdAt: Date; payload: Prisma.JsonValue } | null
) => {
  if (!run) {
    return 'The scout has not been out yet.';
  }
  const when = ukOn(run.createdAt);
  const found = (run.payload as { persisted?: unknown } | null)?.persisted;
  if (typeof found !== 'number') {
    return `The scout was last out ${when}.`;
  }
  return `The scout was last out ${when}. It found ${found || 'no'} new ${found === 1 ? 'home' : 'homes'}.`;
};

export default async function ScoutingSettingsPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [areas, thisWeek, lastRun, started] = await Promise.all([
    getAreas(),
    getAreaLeadStats(),
    database.agentEvent.findFirst({
      where: SCOUT_RUN_WHERE,
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, payload: true },
    }),
    database.setting.findUnique({ where: { key: SCOUT_STARTED_KEY } }),
  ]);
  return (
    <Page
      title="Where the scout looks"
      intro="The towns and postcodes where you buy. The scout looks there for homes with a seller who may need to move quickly."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      <Areas
        initial={areas}
        thisWeek={thisWeek}
        lastRun={lastRunWords(lastRun)}
        outNow={stillLooking(started?.value)}
      />
    </Page>
  );
}
