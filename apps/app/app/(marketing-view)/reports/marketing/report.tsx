import {
  REPORT_STAGES,
  type ReportRow,
  type ReportStage,
  type SummaryLine,
  reportStageLabel,
  stagesInWords,
} from '@/lib/marketing-report';
import { REASONS } from '@/lib/seller-facts';
import { readablePhone } from '@/lib/seller-people';
import { ukDateTime } from '@/lib/uk-time';
import { calmAddress } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import Link from 'next/link';
import { Panel } from '../../../(authenticated)/components/page-frame';

/**
 * The tables on the Marketing report. Where there is no room for columns a
 * row stacks, and what does not fit is said in words under the name.
 */

const HEAD = 'px-4 py-2.5 font-medium first:pl-5 last:pr-5';
const CELL = 'px-4 py-3 first:pl-5 last:pr-5';
const NUMBER = 'hidden text-right tabular-nums @3xl:table-cell';
const LINK = 'font-semibold underline-offset-4 hover:underline';

export function SummaryTable({
  heading,
  lines,
  total,
  linkTo,
}: {
  heading: string;
  lines: SummaryLine[];
  total?: SummaryLine;
  /** The list of its enquiries. */
  linkTo?: (line: SummaryLine) => string | null;
}) {
  const row = (l: SummaryLine, isTotal = false) => {
    const href = linkTo?.(l) ?? null;
    return (
      <tr
        key={l.key}
        className={cn('border-t', isTotal && 'bg-well font-semibold')}
      >
        <th
          scope="row"
          className={`${CELL} text-left font-normal [overflow-wrap:anywhere]`}
        >
          {href ? (
            <Link href={href} scroll={false} className={LINK}>
              {l.label}
            </Link>
          ) : (
            <span className="font-semibold">{l.label}</span>
          )}
          {l.sub && (
            <span className="block text-muted-foreground text-sm">{l.sub}</span>
          )}
          <span className="block @3xl:hidden font-normal text-muted-foreground text-sm">
            {stagesInWords(l.stages)}
          </span>
        </th>
        <td
          className={`${CELL} text-right align-top @3xl:align-middle font-semibold tabular-nums`}
        >
          {l.enquiries}
        </td>
        {REPORT_STAGES.map((s) => (
          <td key={s.key} className={`${CELL} ${NUMBER}`}>
            {l.stages[s.key] || (
              <span className="text-muted-foreground/60">0</span>
            )}
          </td>
        ))}
      </tr>
    );
  };
  return (
    <Panel flush className="@container">
      <table className="w-full text-base">
        <thead className="text-muted-foreground text-sm">
          <tr>
            <th scope="col" className={`${HEAD} text-left`}>
              {heading}
            </th>
            <th scope="col" className={`${HEAD} text-right`}>
              Enquiries
            </th>
            {REPORT_STAGES.map((s) => (
              <th
                key={s.key}
                scope="col"
                title={s.hint}
                className={`${HEAD} ${NUMBER}`}
              >
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => row(l))}
          {total && row(total, true)}
        </tbody>
      </table>
    </Panel>
  );
}

const TONE: Record<ReportStage, string> = {
  new: 'bg-muted text-foreground',
  talking: 'bg-info-tint text-info-ink',
  viewing: 'bg-info-tint text-info-ink',
  offer: 'bg-warn-tint text-warn-ink',
  agreed: 'bg-good-tint text-good-ink',
  lost: 'bg-bad-tint text-bad-ink',
  junk: 'bg-muted text-muted-foreground',
};

/** A row is a small card on a phone, and a line of a table on a computer. */
const STACK =
  'block @3xl:table-cell @3xl:px-4 @3xl:py-3 @3xl:first:pl-5 @3xl:last:pr-5';
const UNDER = 'block text-muted-foreground text-sm';

const joined = (...parts: (string | null)[]) =>
  parts.filter(Boolean).join(', ');

const HEADINGS: [name: string, width: string][] = [
  ['Who', 'w-[25%]'],
  ['Home', 'w-[21%]'],
  ['What brought them', 'w-[25%]'],
  ['Stage now', 'w-[13%]'],
  ['Came in', 'w-[16%]'],
];

/** A long address breaks after its @, not in the middle of a word. */
function Email({ address }: { address: string }) {
  const at = address.indexOf('@') + 1;
  return (
    <span className={UNDER}>
      {address.slice(0, at)}
      <wbr />
      {address.slice(at)}
    </span>
  );
}

export function EnquiryTable({ rows, now }: { rows: ReportRow[]; now: Date }) {
  return (
    <Panel flush className="@container">
      <table className="block @3xl:table w-full table-fixed text-base">
        <thead className="@3xl:table-header-group hidden text-left text-muted-foreground text-sm">
          <tr>
            {HEADINGS.map(([name, width]) => (
              <th key={name} scope="col" className={`${HEAD} ${width}`}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block @3xl:table-row-group">
          {rows.map((r) => (
            <tr
              key={r.id}
              className="flex @3xl:table-row flex-col gap-2 border-t @3xl:p-0 px-5 py-4 align-top [overflow-wrap:anywhere] @3xl:first:border-t first:border-t-0"
            >
              {/* Plain text on purpose: no tel: or mailto: links. This page
                  is for measuring, not for contacting. */}
              <td className={STACK}>
                <span className="block font-semibold">{r.name}</span>
                {r.who && (
                  <span className={`${UNDER} first-letter:uppercase`}>
                    {r.who}
                  </span>
                )}
                {r.phone && (
                  <span className={`${UNDER} whitespace-nowrap tabular-nums`}>
                    {readablePhone(r.phone)}
                  </span>
                )}
                <Email address={r.email} />
              </td>
              <td className={STACK}>
                {calmAddress(r.address)}
                <span className={UNDER}>{r.postcode}</span>
                <span className={UNDER}>{REASONS[r.situation ?? '']}</span>
              </td>
              <td className={STACK}>
                {r.channelLabel}
                <span className={UNDER}>{joined(r.campaign, r.advert)}</span>
                {r.keyword && (
                  <span className={UNDER}>Searched “{r.keyword}”</span>
                )}
                <span className={UNDER}>{joined(r.form, r.landingPath)}</span>
              </td>
              <td className={STACK}>
                <span
                  className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium text-sm ${TONE[r.stage]}`}
                >
                  {reportStageLabel(r.stage)}
                </span>
                {r.lostReason && r.stage === 'lost' && (
                  <span className={`${UNDER} mt-1`}>{r.lostReason}</span>
                )}
              </td>
              <td
                className={`${STACK} @3xl:whitespace-nowrap text-muted-foreground text-sm`}
              >
                {ukDateTime(r.createdAt, now)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
