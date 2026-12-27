import { loadStaffNames } from '@/lib/staff-names';
import { loadPlan } from '@/lib/strategy/live-doc';
import { STRATEGY_PROPOSALS } from '@/lib/strategy/proposals';
import { shortDay, ukOn } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FoldRow } from '../components/fold-row';
import { Page, Panel, Section } from '../components/page-frame';
import { Prose } from '../components/prose';
import { Plan } from './plan';

export const metadata: Metadata = {
  title: 'Strategy — Kept',
  description: 'The plan, and ideas to decide on.',
};

export const dynamic = 'force-dynamic';

export default async function StrategyPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const plan = await loadPlan();
  const names = await loadStaffNames([plan.by]);
  const ideas = STRATEGY_PROPOSALS.filter((p) => p.status === 'for_review');

  return (
    <Page
      title="Strategy"
      width="text"
      intro="The plan you share, and ideas that need a yes or a no."
    >
      {ideas.length > 0 && (
        <Section title="Ideas to decide on">
          <Panel flush>
            {ideas.map((idea) => (
              <FoldRow
                key={idea.id}
                title={idea.title}
                status={`For ${idea.reviewer} to read. Written ${shortDay(new Date(idea.date))}.`}
              >
                <Prose>{idea.markdown}</Prose>
              </FoldRow>
            ))}
          </Panel>
        </Section>
      )}
      <Plan
        markdown={plan.markdown}
        at={plan.at?.toISOString() ?? null}
        changed={
          plan.at
            ? `${(plan.by && names.get(plan.by)) || 'Somebody'} changed it ${ukOn(plan.at)}.`
            : 'Nobody has changed it yet.'
        }
      />
    </Page>
  );
}
