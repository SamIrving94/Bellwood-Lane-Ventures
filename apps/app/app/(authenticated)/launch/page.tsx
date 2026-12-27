import {
  LAUNCH_TASKS,
  type LaunchOwner,
  OWNER_LABELS,
} from '@/lib/launch-checklist';
import { loadTicked } from '@/lib/launch-ticked';
import { currentUser } from '@repo/auth/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PAGE_TABS, Page } from '../components/page-frame';
import { Tabs } from '../components/tabs';
import { LaunchBoard } from './board';

export const metadata: Metadata = {
  title: 'Launch — Kept',
  description: 'The jobs from the October launch, one at a time.',
};

export const dynamic = 'force-dynamic';

const OWNERS = Object.keys(OWNER_LABELS) as LaunchOwner[];

export default async function LaunchPage({
  searchParams,
}: { searchParams: Promise<{ for?: string }> }) {
  const user = await currentUser();
  if (!user) {
    redirect('/sign-in');
  }
  const asked = (await searchParams).for;
  const me = user.firstName?.toLowerCase().startsWith('ant') ? 'ant' : 'sam';
  const owner = OWNERS.find((o) => o === asked) ?? me;
  const ticked = Object.keys(await loadTicked());

  return (
    <Page
      title="Launch"
      width="text"
      intro="The jobs from the October launch, one at a time. Press Done, and the next one comes up."
    >
      <Tabs
        label="Whose jobs"
        className={PAGE_TABS}
        now={owner}
        replace
        tabs={OWNERS.map((o) => ({
          key: o,
          title: OWNER_LABELS[o],
          href: `/launch?for=${o}`,
          count: LAUNCH_TASKS.filter(
            (t) => t.owner === o && !ticked.includes(t.id)
          ).length,
        }))}
      />
      <LaunchBoard key={owner} owner={owner} ticked={ticked} />
    </Page>
  );
}
