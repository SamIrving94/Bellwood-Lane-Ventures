import { restoreVersion } from '@/app/actions/scorer-config/manage';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import {
  DEFAULT_SCORER_CONFIG,
  mergeScorerConfig,
} from '@repo/scouting/src/scorer-config';
import { GaugeIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LinkRow } from '../../components/link-row';
import { Page, Panel } from '../../components/page-frame';
import { Versions } from '../../components/versions';
import { ScoreNumbers } from './score-numbers';

export const metadata: Metadata = {
  title: 'How a home is scored — Kept',
  description: 'What counts for how much when the scout scores a home',
};

export const dynamic = 'force-dynamic';

const HISTORY = 20;

const ScorerConfigPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [versions, inUse] = await Promise.all([
    database.evalConfig.findMany({
      where: { evalType: 'lead_scoring' },
      orderBy: { version: 'desc' },
      take: HISTORY,
      select: { version: true, description: true, createdAt: true },
    }),
    // The newest one that was switched on is the one the scout reads.
    database.evalConfig.findFirst({
      where: { evalType: 'lead_scoring', activatedAt: { not: null } },
      orderBy: { version: 'desc' },
      select: { version: true, config: true },
    }),
  ]);
  return (
    <Page
      title="How a home is scored"
      intro="What counts for how much when the scout scores a home. A change counts from the next time it goes out. Homes it has scored already stay as they are."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-6"
    >
      <ScoreNumbers
        now={inUse ? mergeScorerConfig(inUse.config) : DEFAULT_SCORER_CONFIG}
        first={DEFAULT_SCORER_CONFIG}
      />
      <Panel flush>
        <LinkRow
          href="/leads/calibration"
          icon={GaugeIcon}
          title="How good are the scores?"
        >
          What you thought of each home, beside what the scout said
        </LinkRow>
      </Panel>
      <Versions
        versions={versions}
        inUse={inUse?.version ?? null}
        onRestore={restoreVersion}
      />
    </Page>
  );
};

export default ScorerConfigPage;
