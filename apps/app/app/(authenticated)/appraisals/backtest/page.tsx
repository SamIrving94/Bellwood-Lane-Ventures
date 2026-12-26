import {
  type WorstMissesView,
  countLine,
  parseWorstMisses,
  patternLabel,
  readMessage,
} from '@/lib/worst-misses-view';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../../components/header';

export const metadata: Metadata = {
  title: 'AVM accuracy — Kept',
  description:
    'How the valuation engine has performed against later Land Registry sales.',
};

export const dynamic = 'force-dynamic';

/**
 * /appraisals/backtest — is the AVM any good?
 *
 * Reads the cohort /cron/avm-backtest maintains: every appraisal frozen at
 * decision time, matched monthly to the property's first Land Registry sale
 * after it. Shows the latest roll-up (overall + by confidence, comps path,
 * source, price band, engine version, floor-area source) and the most
 * recent matched sales so a number can be traced to a house.
 *
 * "Worst misses" (Dec 2026) shows the worst tenth of the matched sales and
 * what they share. Code does every count. The model only points at a
 * combination and writes the words; a combination that does not hold up
 * when counted is never stored. Nothing in it changes the valuation.
 *
 * Sample-size honesty is the page's job: under 30 matched sales it says
 * "too few", under 200 it says "directional", and a segment row under 100
 * sales is greyed out and marked "too few".
 */

type Report = {
  n: number;
  mape: number;
  medianApe: number;
  biasPct: number;
  medianSignedPct: number;
  withinPct10: number;
  withinPct20: number;
  intervalCoverage: number | null;
  intervalSampleCount: number;
};

type Summary = {
  n: number;
  overall: Report;
  byConfidence: Record<string, Report>;
  bySource: Record<string, Report>;
  byPropertyType: Record<string, Report>;
  byCsaSource: Record<string, Report>;
  byPriceBand: Record<string, Report>;
  byEngineVersion: Record<string, Report>;
  // Added Oct 2026; events stored before then do not carry it.
  byFloorAreaSource?: Record<string, Report>;
};

type Payload = {
  runId?: string;
  monthLabel?: string;
  thisRun?: {
    checked: number;
    matched: number;
    expired: number;
    excluded: number;
    postcodesQueried: number;
    postcodesDeferred?: number;
    hmlrErrors: number;
  };
  cohort?: {
    pending: number;
    matched: number;
    excluded: number;
    expired: number;
  };
  summary?: Summary;
  // Added Dec 2026; read through parseWorstMisses, never trusted as typed.
  worstMisses?: unknown;
};

const pct = (f: number | null | undefined, dp = 1) =>
  f == null ? '—' : `${(f * 100).toFixed(dp)}%`;
const signedPct = (f: number | null | undefined) =>
  f == null ? '—' : `${f >= 0 ? '+' : ''}${(f * 100).toFixed(1)}%`;
const gbp = (pence: number) =>
  `£${Math.round(pence / 100).toLocaleString('en-GB')}`;
const dateOnly = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '—');

const BAND_LABELS: Record<string, string> = {
  under_250k: 'Under £250k',
  '250k_500k': '£250k–£500k',
  '500k_1m': '£500k–£1m',
  over_1m: 'Over £1m',
};
const CSA_LABELS: Record<string, string> = {
  distance: 'Radius comps',
  hmlr: 'Postcode comps',
  synthetic: 'No comps (fallback)',
};
// The 18 Oct 2026 change sized homes from their own EPC by UPRN; this
// table is how the backtest sets those rows against the rest.
const FLOOR_AREA_LABELS: Record<string, string> = {
  epc_uprn: 'Own EPC (by UPRN)',
  propertydata: 'Address match',
  caller: 'Typed in by hand',
  none: 'No size',
  unknown: 'Not recorded',
};
// Matches MIN_SAMPLE_FOR_SEGMENT in apps/api/app/cron/_lib/avm-backtest.ts.
const MIN_SAMPLE_FOR_SEGMENT = 100;
const SOURCE_LABELS: Record<string, string> = {
  scout_lead: 'Scout leads',
  deal: 'Deals',
  quote: 'Public quotes',
  batch: 'Batch uploads',
  backfill: 'Backfill',
};

const SegmentTable = ({
  title,
  rows,
  labels,
  note,
}: {
  title: string;
  rows: Record<string, Report> | undefined;
  labels?: Record<string, string>;
  note?: string;
}) => {
  if (!rows) return null;
  const entries = Object.entries(rows).sort((a, b) => b[1].n - a[1].n);
  if (entries.length === 0) return null;
  return (
    <section className="rounded-lg border bg-card">
      <h2 className="border-b px-4 py-3 font-semibold text-sm">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="font-medium text-muted-foreground text-sm">
            <tr>
              <th className="px-4 py-2 text-left">Segment</th>
              <th className="px-4 py-2 text-right">Sales</th>
              <th className="px-4 py-2 text-right">Median error</th>
              <th className="px-4 py-2 text-right">Median bias</th>
              <th className="px-4 py-2 text-right">Within 10%</th>
              <th className="px-4 py-2 text-right">Range caught</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([key, r]) => (
              <tr
                key={key}
                className={`border-t ${
                  r.n < MIN_SAMPLE_FOR_SEGMENT ? 'text-muted-foreground' : ''
                }`}
              >
                <td className="px-4 py-2">{labels?.[key] ?? key}</td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {r.n}
                  {r.n < MIN_SAMPLE_FOR_SEGMENT ? (
                    <span className="ml-1 text-xs">· too few</span>
                  ) : null}
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {pct(r.medianApe)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {signedPct(r.medianSignedPct)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {pct(r.withinPct10, 0)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {pct(r.intervalCoverage, 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-4 py-2 text-muted-foreground text-xs">
        {note ? `${note} ` : ''}Read a segment only once it has about{' '}
        {MIN_SAMPLE_FOR_SEGMENT} sales.
      </p>
    </section>
  );
};

type MissHouse = {
  address: string;
  postcode: string;
  pointEstimatePence: number;
  soldPricePence: number | null;
};

const WorstMissesSection = ({
  view,
  houses,
}: {
  view: WorstMissesView | null;
  houses: Map<string, MissHouse>;
}) => {
  if (!view) {
    return (
      <section className="rounded-lg border bg-card">
        <h2 className="border-b px-4 py-3 font-semibold text-sm">
          Worst misses
        </h2>
        <p className="px-4 py-4 text-muted-foreground text-sm">
          Appears after the next monthly check.
        </p>
      </section>
    );
  }
  if (!view.enough) {
    return (
      <section className="rounded-lg border bg-card">
        <h2 className="border-b px-4 py-3 font-semibold text-sm">
          Worst misses
        </h2>
        <p className="px-4 py-4 text-muted-foreground text-sm">
          Needs {view.need} matched sales before the worst ones say anything.
          There {view.n === 1 ? 'is' : 'are'} {view.n} so far.
        </p>
      </section>
    );
  }
  const message = readMessage(view);
  return (
    <section className="rounded-lg border bg-card">
      <h2 className="border-b px-4 py-3 font-semibold text-sm">Worst misses</h2>
      <div className="space-y-5 px-4 py-4">
        <div className="text-sm">
          <p>
            The {view.worstN} worst of {view.n} matched sales. Each missed by{' '}
            {pct(view.thresholdAbsErr, 0)} or more.
          </p>
          <p className="text-muted-foreground">
            {view.overCount} valued too high · {view.underCount} valued too low
          </p>
        </div>

        <div>
          <h3 className="font-medium text-sm">What they share</h3>
          <p className="text-muted-foreground text-xs">Counted by code.</p>
          {view.patterns.length === 0 ? (
            <p className="mt-2 text-muted-foreground text-sm">
              No single feature is clearly more common among the worst.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {view.patterns.map((p) => (
                <li key={patternLabel(p.where)}>
                  <span className="font-medium">{patternLabel(p.where)}</span>
                  <span className="block text-muted-foreground text-xs">
                    {countLine(p, view.worstN)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="font-medium text-sm">The model’s read</h3>
          <p className="text-muted-foreground text-xs">
            The model picks a combination and writes the words. Code does the
            counting. A guess to test, not a finding.
          </p>
          {message ? (
            <p className="mt-2 text-muted-foreground text-sm">{message}</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {view.read.notes.map((note) => (
                <li
                  key={note.title}
                  className="rounded-md border bg-background px-3 py-2 text-sm"
                >
                  <p className="font-medium">{note.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {patternLabel(note.count.where)} ·{' '}
                    {countLine(note.count, view.worstN)}
                  </p>
                  <p className="mt-1.5">{note.reading}</p>
                  {note.test ? (
                    <p className="mt-1.5">
                      <span className="font-medium">To test first: </span>
                      {note.test}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {view.read.status === 'done' && view.read.droppedCount > 0 ? (
            <p className="mt-2 text-muted-foreground text-xs">
              {view.read.droppedCount} of the model’s {view.read.proposed}{' '}
              {view.read.proposed === 1 ? 'pattern' : 'patterns'} did not hold
              up when counted. Not shown.
            </p>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="font-medium text-muted-foreground text-sm">
              <tr>
                <th className="py-2 pr-4 text-left">Miss</th>
                <th className="py-2 pr-4 text-left">Property</th>
                <th className="py-2 pr-4 text-right">Estimate</th>
                <th className="py-2 pr-4 text-right">Sold for</th>
                <th className="py-2 text-right">Error</th>
              </tr>
            </thead>
            <tbody>
              {view.misses.map((m) => {
                const house = houses.get(m.snapshotId);
                return (
                  <tr key={m.ref} className="border-t">
                    <td className="py-2 pr-4 tabular-nums">{m.ref}</td>
                    <td className="py-2 pr-4">
                      <div>
                        {house?.address || 'Appraisal no longer on file'}
                      </div>
                      <div className="text-muted-foreground text-xs">
                        {house ? `${house.postcode} · ` : ''}
                        {(m.features.propertyType ?? '').replaceAll('_', ' ')}
                        {m.features.confidence
                          ? ` · ${m.features.confidence} confidence`
                          : ''}
                      </div>
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">
                      {house ? gbp(house.pointEstimatePence) : '—'}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">
                      {house?.soldPricePence ? gbp(house.soldPricePence) : '—'}
                    </td>
                    <td className="py-2 text-right text-destructive tabular-nums">
                      {signedPct(m.signedErr)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-muted-foreground text-xs">
          Nothing here changes the valuation. A change to the method is tried on
          the hold-out of past sales first.
        </p>
      </div>
    </section>
  );
};

const Tile = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) => (
  <div className="rounded-lg border bg-card px-4 py-3">
    <p className="font-medium text-muted-foreground text-sm">{label}</p>
    <p className="mt-1 font-semibold text-2xl tabular-nums">{value}</p>
    {hint ? <p className="mt-1 text-muted-foreground text-xs">{hint}</p> : null}
  </div>
);

const BacktestPage = async () => {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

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
      take: 40,
      select: {
        id: true,
        address: true,
        postcode: true,
        source: true,
        appraisedAt: true,
        pointEstimatePence: true,
        lowPence: true,
        highPence: true,
        confidenceLevel: true,
        soldPricePence: true,
        soldDate: true,
        engineVersion: true,
      },
    }),
  ]);

  const countOf = (status: string) =>
    counts.find((c) => c.matchStatus === status)?._count._all ?? 0;
  const cohort = {
    pending: countOf('pending'),
    matched: countOf('matched'),
    excluded: countOf('excluded'),
    expired: countOf('expired'),
  };
  const frozen =
    cohort.pending + cohort.matched + cohort.excluded + cohort.expired;

  const payload = (latest?.payload ?? null) as Payload | null;
  const summary = payload?.summary ?? null;
  const overall = summary?.overall ?? null;

  // The worst misses are stored by snapshot id only; the house is looked up
  // here, for the founder, and never leaves the dashboard.
  const worst = parseWorstMisses(payload?.worstMisses);
  const missIds = worst?.enough ? worst.misses.map((m) => m.snapshotId) : [];
  const missRows =
    missIds.length > 0
      ? await database.avmSnapshot.findMany({
          where: { id: { in: missIds } },
          select: {
            id: true,
            address: true,
            postcode: true,
            pointEstimatePence: true,
            soldPricePence: true,
          },
        })
      : [];
  const houses = new Map(missRows.map((r) => [r.id, r]));

  const verdict =
    !overall || overall.n < 30
      ? 'Too few matched sales to read yet. Every appraisal is frozen and checked monthly; this fills in on its own.'
      : overall.n < 200
        ? 'Directional only. Trust the headline once 200+ sales have matched.'
        : 'Sample is large enough to act on.';

  return (
    <>
      <Header
        pages={[{ title: 'Deep appraisals', url: '/appraisals' }]}
        page="AVM accuracy"
      />
      <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
        <div>
          <p className="font-medium text-muted-foreground text-sm">
            Appraisals · Backtest
          </p>
          <h1 className="mt-1 font-semibold text-2xl tracking-tight">
            Is the valuation engine any good?
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground text-sm">
            Every appraisal is frozen the moment it is made. Once a month the
            engine's number is checked against the property's first Land
            Registry sale after that date, for homes we did not buy. Median
            error is the headline. Bias says which way it leans.
          </p>
          <p className="mt-2 max-w-2xl text-sm">{verdict}</p>
          {latest ? (
            <p className="mt-1 text-muted-foreground text-xs">
              Last checked {dateOnly(latest.createdAt)}
              {payload?.thisRun
                ? ` · ${payload.thisRun.matched} new matches · ${payload.thisRun.postcodesQueried} postcodes queried${payload.thisRun.hmlrErrors ? ` · ${payload.thisRun.hmlrErrors} Land Registry errors` : ''}`
                : ''}
            </p>
          ) : (
            <p className="mt-1 text-muted-foreground text-xs">
              The monthly check has not run yet.
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Frozen appraisals" value={String(frozen)} />
          <Tile
            label="Waiting for a sale"
            value={String(cohort.pending)}
            hint="Written off after 18 months unsold"
          />
          <Tile label="Matched sales" value={String(cohort.matched)} />
          <Tile
            label="Excluded"
            value={String(cohort.excluded)}
            hint="We bought them — not a market price"
          />
        </div>

        {overall && overall.n > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile
              label="Median error"
              value={pct(overall.medianApe)}
              hint="Half the estimates were closer than this"
            />
            <Tile
              label="Median bias"
              value={signedPct(overall.medianSignedPct)}
              hint={
                overall.medianSignedPct > 0.02
                  ? 'Leans high — over-values'
                  : overall.medianSignedPct < -0.02
                    ? 'Leans low — under-values'
                    : 'No lean either way'
              }
            />
            <Tile
              label="Within 10% / 20%"
              value={`${pct(overall.withinPct10, 0)} / ${pct(overall.withinPct20, 0)}`}
            />
            <Tile
              label="Range caught the sale"
              value={pct(overall.intervalCoverage, 0)}
              hint={`Target 80% · ${overall.intervalSampleCount} with a range`}
            />
          </div>
        ) : null}

        {latest ? <WorstMissesSection view={worst} houses={houses} /> : null}

        {summary ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <SegmentTable
              title="By confidence label"
              rows={summary.byConfidence}
            />
            <SegmentTable
              title="By comps path"
              rows={summary.byCsaSource}
              labels={CSA_LABELS}
            />
            <SegmentTable
              title="By where it came from"
              rows={summary.bySource}
              labels={SOURCE_LABELS}
            />
            <SegmentTable
              title="By sale price"
              rows={summary.byPriceBand}
              labels={BAND_LABELS}
            />
            <SegmentTable
              title="By property type"
              rows={summary.byPropertyType}
            />
            <SegmentTable
              title="By engine version"
              rows={summary.byEngineVersion}
            />
            <SegmentTable
              title="By where the floor area came from"
              rows={summary.byFloorAreaSource}
              labels={FLOOR_AREA_LABELS}
              note="Own-EPC sizing started 18 Oct 2026. Address matches before then used a looser match, so compare engine versions too."
            />
          </div>
        ) : null}

        <section className="rounded-lg border bg-card">
          <h2 className="border-b px-4 py-3 font-semibold text-sm">
            Latest matched sales
          </h2>
          {recent.length === 0 ? (
            <p className="px-4 py-6 text-muted-foreground text-sm">
              No matches yet. A sale takes months to complete and register, so
              the first rows land a few months after the first appraisals.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="font-medium text-muted-foreground text-sm">
                  <tr>
                    <th className="px-4 py-2 text-left">Property</th>
                    <th className="px-4 py-2 text-left">Appraised</th>
                    <th className="px-4 py-2 text-right">Estimate</th>
                    <th className="px-4 py-2 text-left">Sold</th>
                    <th className="px-4 py-2 text-right">Price</th>
                    <th className="px-4 py-2 text-right">Error</th>
                    <th className="px-4 py-2 text-left">Conf.</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r) => {
                    const sold = r.soldPricePence ?? 0;
                    const err =
                      sold > 0 ? (r.pointEstimatePence - sold) / sold : null;
                    const inRange =
                      r.lowPence != null &&
                      r.highPence != null &&
                      sold >= r.lowPence &&
                      sold <= r.highPence;
                    return (
                      <tr key={r.id} className="border-t">
                        <td className="px-4 py-2">
                          <div>{r.address || '—'}</div>
                          <div className="text-muted-foreground text-xs">
                            {r.postcode} · {SOURCE_LABELS[r.source] ?? r.source}
                            {r.engineVersion ? ` · ${r.engineVersion}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-2 tabular-nums">
                          {dateOnly(r.appraisedAt)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {gbp(r.pointEstimatePence)}
                        </td>
                        <td className="px-4 py-2 tabular-nums">
                          {dateOnly(r.soldDate)}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {sold > 0 ? gbp(sold) : '—'}
                        </td>
                        <td
                          className={`px-4 py-2 text-right tabular-nums ${
                            err != null && Math.abs(err) > 0.1
                              ? 'text-destructive'
                              : ''
                          }`}
                        >
                          {signedPct(err)}
                          {inRange ? '' : err != null ? ' · outside range' : ''}
                        </td>
                        <td className="px-4 py-2">
                          {r.confidenceLevel ?? '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
};

export default BacktestPage;
