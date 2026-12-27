import { type Cell, PLAIN, STEP, countFor, readAsk } from '@/lib/scout-ask';
import { readCells, readLastRun, readScout } from '@/lib/scout-queries';
import { ukPast } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { Page } from '../components/page-frame';
import { IntroBones } from '../components/shell/bones';
import { HomeCardBones } from './components/card-bones';
import { Scout } from './components/scout';
import { ScoutMenu } from './components/scout-menu';

export const metadata: Metadata = {
  title: 'Scout — Kept',
  description: 'Homes worth a look, before their owners come to us.',
};

export const dynamic = 'force-dynamic';

const newOnes = (cells: Cell[]) =>
  countFor(cells, { ...PLAIN, list: 'new', show: STEP });

/** How many are waiting, and when the scout last went looking. */
async function HowMany() {
  const [cells, last] = await Promise.all([readCells(), readLastRun()]);
  if (cells.length === 0 && !last) {
    return <p>Homes worth a look, before their owners come to us.</p>;
  }
  const n = newOnes(cells);
  return (
    <p className="animate-appear">
      {n === 0
        ? 'No new homes to look at.'
        : `${n} new ${n === 1 ? 'home' : 'homes'} to look at.`}
      {last && ` The scout last looked ${lastLook(last)}.`}
    </p>
  );
}

/** "at 7:12am", "yesterday", "on Thursday", "on 4 Dec". */
function lastLook(at: Date): string {
  const when = ukPast(at);
  if (/[ap]m$/.test(when)) {
    return `today at ${when}`;
  }
  return when === 'Yesterday' ? 'yesterday' : `on ${when}`;
}

async function Menu() {
  return <ScoutMenu fresh={newOnes(await readCells())} />;
}

async function Homes({ ask }: { ask: ReturnType<typeof readAsk> }) {
  const page = await readScout(ask);
  const { lastRun, cells } = page;
  return (
    <Scout ask={ask} page={page} neverRan={!lastRun && cells.length === 0} />
  );
}

const ScoutPage = async ({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const ask = readAsk(await searchParams);
  return (
    <Page
      title="Scout"
      intro={
        <Suspense fallback={<IntroBones lines={[2, 1]} />}>
          <HowMany />
        </Suspense>
      }
      actions={
        <Suspense fallback={<ScoutMenu />}>
          <Menu />
        </Suspense>
      }
    >
      <Suspense fallback={<HomeCardBones />}>
        <Homes ask={ask} />
      </Suspense>
    </Page>
  );
};

export default ScoutPage;
