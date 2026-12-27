import { getRoutingTable } from '@/app/actions/ai-routing/update';
import {
  type Failure,
  type Used,
  costOf,
  dollars,
  jobName,
  jobOf,
  modelName,
  sortFailures,
} from '@/lib/ai-jobs';
import { longAgo } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Page, Panel, Section, Stat, Stats } from '../../components/page-frame';
import { AiJob, type Job, ModelList } from './ai-job';

export const metadata: Metadata = {
  title: 'AI — Kept',
  description: 'What AI does for Kept, which one does it, and what it costs',
};

export const dynamic = 'force-dynamic';

const DAYS = 30;
const DAY_MS = 86_400_000;

type Tally = {
  calls: number;
  failed: number;
  used: Used[];
  /** What the model being tried beside it would have cost. */
  tried: Used[];
  models: Map<string, number>;
};

const tally = (): Tally => ({
  calls: 0,
  failed: 0,
  used: [],
  tried: [],
  models: new Map(),
});

/** Every call in the last month, added up by the job it was for. */
async function readJobs() {
  const rows = await database.llmCallLog.groupBy({
    by: ['feature', 'model', 'success'],
    where: { createdAt: { gte: new Date(Date.now() - DAYS * DAY_MS) } },
    _count: { _all: true },
    _sum: { inputTokens: true, outputTokens: true },
  });
  const jobs = new Map<string, Tally>();
  for (const row of rows) {
    const { job, tried } = jobOf(row.feature);
    const t = jobs.get(job) ?? tally();
    jobs.set(job, t);
    const used = {
      model: row.model,
      in: row._sum.inputTokens ?? 0,
      out: row._sum.outputTokens ?? 0,
    };
    if (tried) {
      t.tried.push(used);
      continue;
    }
    t.used.push(used);
    t.calls += row._count._all;
    t.failed += row.success ? 0 : row._count._all;
    t.models.set(row.model, (t.models.get(row.model) ?? 0) + row._count._all);
  }
  return jobs;
}

/** Enough to see what keeps going wrong. */
const LOOK_AT = 300;
const SHOW = 6;

/** What did not work, and why. Its own read: it is only words on a page. */
const readFailures = async (): Promise<Failure[]> => {
  const rows = await database.llmCallLog.findMany({
    where: {
      success: false,
      createdAt: { gte: new Date(Date.now() - DAYS * DAY_MS) },
    },
    orderBy: { createdAt: 'desc' },
    take: LOOK_AT,
    select: { feature: true, errorReason: true, createdAt: true },
  });
  return sortFailures(rows).slice(0, SHOW);
};

const times = (n: number) =>
  n === 1 ? 'once' : `${n.toLocaleString('en-GB')} times`;

const statusOf = (t: Tally): string => {
  if (t.calls === 0) {
    return 'Not used this month';
  }
  const [most] = [...t.models].sort((a, b) => b[1] - a[1]);
  const line = `${most ? `${modelName(most[0])}. ` : ''}Used ${times(t.calls)}, ${dollars(costOf(t.used))}`;
  const [other] = t.tried;
  return other
    ? `${line}. ${modelName(other.model)} beside it: ${dollars(costOf(t.tried))}`
    : line;
};

/** One in twenty is a blip. More than that is worth a look. */
const TOO_MANY = 0.05;

const troubleOf = (t: Tally): string | null =>
  t.failed > 0 && t.failed / t.calls > TOO_MANY
    ? `${t.failed.toLocaleString('en-GB')} of ${t.calls.toLocaleString('en-GB')} did not work this month`
    : null;

const AiSettingsPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [tallies, routes, failures] = await Promise.all([
    readJobs(),
    getRoutingTable(),
    readFailures(),
  ]);
  for (const feature of Object.keys(routes)) {
    if (!tallies.has(feature)) {
      tallies.set(feature, tally());
    }
  }
  const jobs: Job[] = [...tallies]
    .sort(
      ([a, x], [b, y]) =>
        costOf(y.used) - costOf(x.used) || jobName(a).localeCompare(jobName(b))
    )
    .map(([feature, t]) => ({
      feature,
      name: jobName(feature),
      status: statusOf(t),
      trouble: troubleOf(t),
      route: routes[feature] ?? {},
    }));
  const all = [...tallies.values()];
  const calls = all.reduce((sum, t) => sum + t.calls, 0);
  const failed = all.reduce((sum, t) => sum + t.failed, 0);

  return (
    <Page
      title="AI"
      intro="What AI does for Kept, which one does it, and about what it costs."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      {jobs.length === 0 ? (
        <Panel>
          <p className="font-semibold text-base">
            AI has not done any work yet.
          </p>
          <p className="text-muted-foreground">
            Each job shows here once it has been done for the first time.
          </p>
        </Panel>
      ) : (
        <>
          <Section title="The last 30 days">
            <Stats>
              <Stat
                label="Spent, about"
                value={dollars(
                  costOf(all.flatMap((t) => [...t.used, ...t.tried]))
                )}
              />
              <Stat label="Times used" value={calls.toLocaleString('en-GB')} />
              <Stat
                label="Did not work"
                value={failed.toLocaleString('en-GB')}
              />
            </Stats>
          </Section>
          {failures.length > 0 && (
            <Section title="Why some did not work" intro="The newest first.">
              <Panel flush>
                <ul className="divide-y">
                  {failures.map((f) => (
                    <li key={`${f.job}|${f.why}`} className="px-4 py-3.5">
                      <p className="font-semibold text-base leading-snug">
                        {jobName(f.job)}
                      </p>
                      <p className="mt-0.5 text-base leading-snug [overflow-wrap:anywhere]">
                        {f.why}
                      </p>
                      <p className="mt-0.5 text-muted-foreground text-sm">
                        {f.times === 1
                          ? 'Once, '
                          : `${f.times} times, the last one `}
                        {longAgo(f.last)}
                      </p>
                    </li>
                  ))}
                </ul>
              </Panel>
            </Section>
          )}
          <Section
            title="The jobs it does"
            intro="The dearest first. You should not need to change these."
          >
            <Panel flush>
              {jobs.map((job) => (
                <AiJob key={job.feature} job={job} />
              ))}
            </Panel>
            <ModelList />
          </Section>
        </>
      )}
    </Page>
  );
};

export default AiSettingsPage;
