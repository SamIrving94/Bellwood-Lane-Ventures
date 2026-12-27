import { conditionLabel } from '@/lib/worst-misses-view';
import { cn } from '@repo/design-system/lib/utils';
import { FoldRow } from '../../components/fold-row';
import { Panel } from '../../components/page-frame';

/** One roll-up the monthly check stored (apps/api/app/cron/avm-backtest). */
export type Report = {
  n: number;
  medianApe: number;
  medianSignedPct: number;
  withinPct10: number;
  withinPct20: number;
  intervalCoverage: number | null;
  intervalSampleCount: number;
};

export type Summary = {
  overall: Report;
  byConfidence: Record<string, Report>;
  bySource: Record<string, Report>;
  byPropertyType: Record<string, Report>;
  byCsaSource: Record<string, Report>;
  byPriceBand: Record<string, Report>;
  byEngineVersion: Record<string, Report>;
  /** Added Oct 2026. Older ones do not carry it. */
  byFloorAreaSource?: Record<string, Report>;
};

export const percent = (share: number | null | undefined, places = 0) =>
  share === null || share === undefined
    ? 'Not known'
    : `${(share * 100).toFixed(places)}%`;

/** Under this it lands on the money as often as either side of it. */
const LEANS = 0.005;

/** "4.2% too high". */
export const lean = (signed: number): string =>
  Math.abs(signed) < LEANS
    ? 'Neither way'
    : `${percent(Math.abs(signed), 1)} too ${signed > 0 ? 'high' : 'low'}`;

/** Matches MIN_SAMPLE_FOR_SEGMENT in apps/api/app/cron/_lib/avm-backtest.ts. */
const ENOUGH = 100;

const GROUPS: {
  title: string;
  key: keyof Omit<Summary, 'overall'>;
  /** What the labels are kept under (lib/worst-misses-view.ts). */
  feature: string;
  note?: string;
}[] = [
  { title: 'How sure it was', key: 'byConfidence', feature: 'confidence' },
  { title: 'Which sales it used', key: 'byCsaSource', feature: 'compsPath' },
  { title: 'Kind of home', key: 'byPropertyType', feature: 'propertyType' },
  { title: 'What it sold for', key: 'byPriceBand', feature: 'priceBand' },
  { title: 'Where we found it', key: 'bySource', feature: 'source' },
  {
    title: 'How we knew its size',
    key: 'byFloorAreaSource',
    feature: 'floorAreaSource',
    note: 'Sizes from the home’s own energy certificate began on 18 October 2026. Before that, a looser match by address was used.',
  },
  {
    title: 'Version of the app',
    key: 'byEngineVersion',
    feature: 'engineVersion',
  },
];

/** The same sales, split another way each time. */
export function Groups({ summary }: { summary: Summary }) {
  return (
    <Panel flush>
      {GROUPS.map(({ title, key, feature, note }) => {
        const rows = Object.entries(summary[key] ?? {}).sort(
          (a, b) => b[1].n - a[1].n
        );
        const enough = rows.filter(([, r]) => r.n >= ENOUGH).length;
        return rows.length === 0 ? null : (
          <FoldRow
            key={key}
            title={title}
            status={
              enough === 0
                ? 'Too few sales in each to read yet'
                : `${enough} of ${rows.length} have enough sales to read`
            }
          >
            <GroupTable
              rows={rows.map(([value, r]) => [
                conditionLabel({ feature, value }),
                r,
              ])}
            />
            <p className="mt-3 text-muted-foreground text-sm">
              {note ? `${note} ` : ''}Read a line only once it has {ENOUGH}{' '}
              sales.
            </p>
          </FoldRow>
        );
      })}
    </Panel>
  );
}

const NUMBER = 'px-2 py-2.5 text-right tabular-nums last:pr-0';
const WIDE = 'hidden @xl:table-cell';

function GroupTable({ rows }: { rows: [label: string, Report][] }) {
  return (
    <div className="@container overflow-x-auto">
      <table className="w-full">
        <thead className="text-muted-foreground text-sm">
          <tr>
            <th scope="col" className="py-2 text-left font-medium">
              <span className="sr-only">Group</span>
            </th>
            <th scope="col" className={`${NUMBER} font-medium`}>
              Sales
            </th>
            <th scope="col" className={`${NUMBER} font-medium`}>
              Usual miss
            </th>
            <th scope="col" className={`${NUMBER} ${WIDE} font-medium`}>
              It leans
            </th>
            <th scope="col" className={`${NUMBER} ${WIDE} font-medium`}>
              Within 10%
            </th>
            <th scope="col" className={`${NUMBER} ${WIDE} font-medium`}>
              In our range
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, r]) => (
            <tr
              key={label}
              className={cn(
                'border-t',
                r.n < ENOUGH && 'text-muted-foreground'
              )}
            >
              <th scope="row" className="py-2.5 pr-2 text-left font-medium">
                {label}
                {r.n < ENOUGH && (
                  <span className="block font-normal text-sm">Too few</span>
                )}
              </th>
              <td className={NUMBER}>{r.n}</td>
              <td className={NUMBER}>{percent(r.medianApe, 1)}</td>
              <td className={`${NUMBER} ${WIDE}`}>{lean(r.medianSignedPct)}</td>
              <td className={`${NUMBER} ${WIDE}`}>{percent(r.withinPct10)}</td>
              <td className={`${NUMBER} ${WIDE}`}>
                {percent(r.intervalCoverage)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
