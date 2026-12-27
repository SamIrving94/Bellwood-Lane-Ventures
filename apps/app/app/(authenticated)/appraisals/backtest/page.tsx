import { signedInOnly } from '@/lib/signed-in';
import { ukOn } from '@/lib/uk-time';
import { parseWorstMisses } from '@/lib/worst-misses-view';
import { database } from '@repo/database';
import { cn } from '@repo/design-system/lib/utils';
import type { Metadata } from 'next';
import { Facts } from '../../components/facts';
import { Page, Panel, Section, Stat, Stats } from '../../components/page-frame';
import { ShowMore } from '../../components/show-more';
import { Note } from '../../components/tone';
import { Groups, type Report, type Summary, lean, percent } from './groups';
import { Sold } from './sold';
import { Worst } from './worst';

export const metadata: Metadata = {
  title: 'Valuation accuracy — Kept',
};

export const dynamic = 'force-dynamic';

/**
 * Is our valuation any good? Every one is kept as it was made (AvmSnapshot),
 * and a monthly job (apps/api/app/cron/avm-backtest) looks up what those homes
 * really sold for. This page shows the latest reading.
 *
 * Being honest about how few sales there are is the page's job. Under 30 it
 * says it is too early, under 200 it is only a first hint, and a line in a
 * table with under 100 is greyed out and marked "Too few". For the founders
 * only.
 */

type Payload = {
  thisRun?: { matched: number; hmlrErrors: number };
  summary?: Summary;
  /** Added Dec 2026. Read through parseWorstMisses, never trusted as typed. */
  worstMisses?: unknown;
};

const SOLD_HOME = {
  id: true,
  address: true,
  postcode: true,
  appraisedAt: true,
  pointEstimatePence: true,
  lowPence: true,
  highPence: true,
  soldPricePence: true,
  soldDate: true,
} as const;

const LATEST = 40;
const FIRST = 8;

const loadReading = async () => {
  const [latest, counts, recent] = await Promise.all([
    database.agentEvent.findFirst({
      where: { eventType: 'avm_backtest' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, payload: true },
    }),
    database.avmSnapshot.groupBy({
      by: ['matchStatus'],
      _count: { _all: true },
    }),
    database.avmSnapshot.findMany({
      where: { matchStatus: 'matched' },
      orderBy: { matchedAt: 'desc' },
      take: LATEST,
      select: SOLD_HOME,
    }),
  ]);
  const payload = (latest?.payload ?? null) as Payload | null;
  const worst = parseWorstMisses(payload?.worstMisses);
  // The worst ones are stored by number only. The home is looked up here.
  const worstHomes = worst?.enough
    ? await database.avmSnapshot.findMany({
        where: { id: { in: worst.misses.map((m) => m.snapshotId) } },
        select: SOLD_HOME,
      })
    : [];
  return {
    at: latest?.createdAt ?? null,
    payload,
    worst,
    worstHomes: new Map(worstHomes.map((h) => [h.id, h])),
    recent,
    count: (status: string) =>
      counts.find((c) => c.matchStatus === status)?._count._all ?? 0,
  };
};

const EARLY = 30;
const ENOUGH = 200;

function Verdict({ overall }: { overall: Report | undefined }) {
  const n = overall?.n ?? 0;
  if (n < EARLY) {
    return (
      <Note title="Too early to say">
        A sale takes months to finish and be registered. This fills in by
        itself.
      </Note>
    );
  }
  return n < ENOUGH ? (
    <Note tone="warn" title="Only a first hint">
      Wait for {ENOUGH} sales before you lean on these numbers. There are {n}.
    </Note>
  ) : (
    <Note tone="good" title="Enough sales to go on">
      These numbers come from {n} sales.
    </Note>
  );
}

function Numbers({ overall }: { overall: Report }) {
  return (
    <Stats>
      <Stat
        label="Usual miss"
        value={percent(overall.medianApe, 1)}
        hint="Half were closer than this"
      />
      <Stat
        label="It leans"
        value={lean(overall.medianSignedPct)}
        hint="The middle one of them all"
      />
      <Stat
        label="Within 10%"
        value={percent(overall.withinPct10)}
        hint={`${percent(overall.withinPct20)} are within 20%`}
      />
      <Stat
        label="In our range"
        value={percent(overall.intervalCoverage)}
        hint={`We aim for 80%. From ${overall.intervalSampleCount}`}
      />
    </Stats>
  );
}

const lastLooked = (at: Date | null, run: Payload['thisRun']): string => {
  if (!at) {
    return 'The first check has not run yet.';
  }
  const found = run ? ` and found ${run.matched} new sales` : '';
  const missed = run?.hmlrErrors
    ? ` The Land Registry did not answer ${run.hmlrErrors} times.`
    : '';
  return `We last looked ${ukOn(at)}${found}.${missed}`;
};

const AccuracyPage = async () => {
  await signedInOnly();
  const { at, payload, worst, worstHomes, recent, count } = await loadReading();
  const summary = payload?.summary;
  const overall = summary?.overall;
  const kept = ['pending', 'matched', 'excluded', 'expired'].reduce(
    (sum, status) => sum + count(status),
    0
  );
  // Before the first check there is only the one column to show.
  const checked = Boolean(at) || recent.length > 0;
  return (
    <Page
      title="Valuation accuracy"
      intro={`We keep every valuation as it was made. Once a month we look up what those homes really sold for. ${lastLooked(at, payload?.thisRun)}`}
    >
      <Verdict overall={overall} />
      {overall && overall.n > 0 && <Numbers overall={overall} />}

      <div
        className={cn(
          'grid gap-6 lg:gap-8',
          checked && 'lg:grid-cols-[minmax(0,1fr)_21rem]'
        )}
      >
        {checked && (
          <div className="flex min-w-0 flex-col gap-6">
            {at && (
              <Section title="The worst ones">
                <Worst view={worst} homes={worstHomes} />
              </Section>
            )}
            {recent.length > 0 && (
              <Section title="Latest sales">
                <Panel className="py-1.5">
                  <ShowMore first={FIRST} what="sales">
                    {recent.map((home) => (
                      <Sold key={home.id} home={home} />
                    ))}
                  </ShowMore>
                </Panel>
              </Section>
            )}
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="What we keep">
            <Panel>
              <Facts
                facts={[
                  { label: 'Valuations', value: String(kept) },
                  { label: 'Sold since', value: String(count('matched')) },
                  {
                    label: 'Not sold yet',
                    value: String(count('pending')),
                    note: 'We stop looking after 18 months',
                  },
                  { label: 'Never sold', value: String(count('expired')) },
                  {
                    label: 'Left out',
                    value: String(count('excluded')),
                    note: 'We bought them, so it is not a market price',
                  },
                ]}
              />
            </Panel>
          </Section>
          <p className="text-muted-foreground text-sm">
            Nothing here changes how a home is valued. A change to the method is
            tried on past sales first.
          </p>
        </div>
      </div>

      {summary && (
        <Section
          title="Split another way"
          intro="The same sales, in smaller groups."
        >
          <Groups summary={summary} />
        </Section>
      )}
    </Page>
  );
};

export default AccuracyPage;
