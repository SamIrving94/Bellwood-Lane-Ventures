import { getDashboardRole } from '@/lib/dashboard-role';
import {
  REPORT_STAGES,
  REPORT_WINDOWS,
  type ReportStage,
  type SummaryLine,
  filterByChannel,
  formatReportDate,
  parseReportChannel,
  parseReportWindow,
  reportStageLabel,
  summariseReport,
} from '@/lib/marketing-report';
import { REPORT_MAX_ROWS, loadReport } from '@/lib/marketing-report-queries';
import { LEAD_CHANNEL_LABELS } from '@repo/analytics/lead-source';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Marketing report — Kept',
  description: 'Every enquiry, the advert it came from, and where it stands.',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const STAGE_TONE: Record<ReportStage, string> = {
  new: 'bg-slate-100 text-slate-700',
  talking: 'bg-blue-100 text-blue-700',
  viewing: 'bg-indigo-100 text-indigo-700',
  offer: 'bg-amber-100 text-amber-800',
  agreed: 'bg-emerald-100 text-emerald-700',
  lost: 'bg-rose-100 text-rose-700',
  junk: 'bg-slate-100 text-slate-500',
};

const TH = 'px-4 py-2.5 text-right';
const TD = 'px-4 py-2.5 text-right tabular-nums';

const reportHref = (days: number, channel: string | null) => {
  const params = new URLSearchParams({ days: String(days) });
  if (channel) {
    params.set('channel', channel);
  }
  return `/reports/marketing?${params.toString()}`;
};

const SummaryTable = ({
  heading,
  lines,
  total,
  days,
  linkChannels,
}: {
  heading: string;
  lines: SummaryLine[];
  total?: SummaryLine;
  days: number;
  linkChannels: boolean;
}) => (
  <div className="overflow-x-auto">
    <table className="min-w-full divide-y divide-slate-200 text-sm">
      <thead className="bg-slate-50 text-muted-foreground text-xs uppercase tracking-widest">
        <tr>
          <th className="px-4 py-2.5 text-left">{heading}</th>
          <th className={TH}>Enquiries</th>
          {REPORT_STAGES.map((s) => (
            <th key={s.key} className={TH} title={s.hint}>
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200">
        {lines.map((l) => (
          <tr key={l.key}>
            <td className="px-4 py-2.5">
              {linkChannels && l.channel ? (
                <Link
                  href={reportHref(days, l.channel)}
                  className="font-medium underline-offset-2 hover:underline"
                >
                  {l.label}
                </Link>
              ) : (
                <span className="font-medium">{l.label}</span>
              )}
              {l.sub && (
                <span className="ml-2 text-muted-foreground text-xs">
                  {l.sub}
                </span>
              )}
            </td>
            <td className={`${TD} font-medium`}>{l.enquiries}</td>
            {REPORT_STAGES.map((s) => (
              <td key={s.key} className={TD}>
                {l.stages[s.key] || <span className="text-slate-300">0</span>}
              </td>
            ))}
          </tr>
        ))}
        {total && (
          <tr className="bg-slate-50 font-semibold">
            <td className="px-4 py-2.5">Total</td>
            <td className={TD}>{total.enquiries}</td>
            {REPORT_STAGES.map((s) => (
              <td key={s.key} className={TD}>
                {total.stages[s.key]}
              </td>
            ))}
          </tr>
        )}
      </tbody>
    </table>
  </div>
);

type PageProperties = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const MarketingReportPage = async ({ searchParams }: PageProperties) => {
  // The check lives HERE, not only in the layout: a layout is not re-run on
  // every navigation (see lib/dashboard-role.ts, rule 2).
  if (!(await getDashboardRole())) {
    notFound();
  }

  const params = await searchParams;
  const days = parseReportWindow(params.days);
  const channel = parseReportChannel(params.channel);

  const { rows, truncated, complete } = await loadReport(days);
  const summary = summariseReport(rows);
  const shown = filterByChannel(rows, channel);

  const exportParams = new URLSearchParams({ days: String(days) });
  if (channel) {
    exportParams.set('channel', channel);
  }

  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl tracking-tight">
            Marketing report
          </h1>
          <p className="mt-1 max-w-2xl text-muted-foreground text-sm">
            Every enquiry, the advert it came from, and where it stands now.
            Read-only.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <nav
            aria-label="Time window"
            className="flex overflow-hidden rounded-lg border text-sm"
          >
            {REPORT_WINDOWS.map((w) => (
              <Link
                key={w}
                href={reportHref(w, channel)}
                aria-current={w === days ? 'page' : undefined}
                className={`px-3 py-1.5 ${
                  w === days
                    ? 'bg-slate-900 font-medium text-white'
                    : 'hover:bg-slate-50'
                }`}
              >
                {w === 365 ? '1 year' : `${w} days`}
              </Link>
            ))}
          </nav>
          {/* A plain link, not next/link: it is a file download. */}
          <a
            href={`/reports/marketing/export?${exportParams.toString()}`}
            className="rounded-lg border bg-white px-3 py-1.5 font-medium text-sm hover:bg-slate-50"
          >
            Download spreadsheet
          </a>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 text-sm">
        <strong>For measuring ads only.</strong> These are sellers&rsquo;
        private details. Kept contacts every seller itself, so please do not
        call, text or email anyone listed here, and do not share the list.
      </div>

      {!complete && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900 text-sm">
          <strong>Sources and stages could not be read just now.</strong> The
          enquiries below are real, but the &ldquo;came from&rdquo; and
          &ldquo;stage&rdquo; columns are not filled in. Tell the Kept team.
        </div>
      )}

      {/* By source */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="px-4 pt-4 pb-3">
          <h2 className="text-muted-foreground text-xs uppercase tracking-widest">
            By source · last {days} days
          </h2>
          <p className="mt-1 text-muted-foreground text-xs">
            Each enquiry is counted once, under the stage it is at today. Click
            a source to list only its enquiries.
          </p>
        </div>
        {summary.total.enquiries === 0 ? (
          <p className="border-slate-200 border-t px-4 py-6 text-sm">
            <strong>No enquiries in this window.</strong> Try a longer one.
          </p>
        ) : (
          <SummaryTable
            heading="Source"
            lines={summary.channels}
            total={summary.total}
            days={days}
            linkChannels
          />
        )}
        <div className="space-y-1 border-slate-200 border-t px-4 py-3 text-muted-foreground text-xs">
          <p>
            <strong>Facebook / Instagram</strong> is a click with no UTM tags:
            an advert or a post, which look the same. <strong>Meta ads</strong>{' '}
            is a tagged ad link or an instant form.
          </p>
          <p>
            <strong>Not recorded</strong>: the enquiry did not come through the
            website or an instant form, or arrived before sources were saved
            (November 2026).
          </p>
        </div>
      </section>

      {/* By campaign and advert */}
      {summary.adverts.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="px-4 pt-4 pb-3">
            <h2 className="text-muted-foreground text-xs uppercase tracking-widest">
              By campaign and advert · last {days} days
            </h2>
            <p className="mt-1 text-muted-foreground text-xs">
              Only enquiries that name a campaign. The advert&rsquo;s name is
              the link&rsquo;s <code>utm_content</code>; a Google campaign with
              no tags shows as its number.
            </p>
          </div>
          <SummaryTable
            heading="Campaign · advert"
            lines={summary.adverts}
            days={days}
            linkChannels={false}
          />
        </section>
      )}

      {/* Every enquiry */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3">
          <h2 className="text-muted-foreground text-xs uppercase tracking-widest">
            {shown.length} {shown.length === 1 ? 'enquiry' : 'enquiries'}
            {channel ? ` · ${LEAD_CHANNEL_LABELS[channel]}` : ''} · newest first
          </h2>
          {channel && (
            <Link
              href={reportHref(days, null)}
              className="text-sm underline underline-offset-2"
            >
              Show all sources
            </Link>
          )}
        </div>
        {truncated && (
          <p className="border-slate-200 border-t bg-amber-50 px-4 py-2 text-amber-900 text-xs">
            Showing the newest {REPORT_MAX_ROWS}. Pick a shorter window to see a
            complete list.
          </p>
        )}
        {shown.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-muted-foreground text-xs uppercase tracking-widest">
                <tr>
                  <th className="px-4 py-2.5 text-left">Date</th>
                  <th className="px-4 py-2.5 text-left">Name</th>
                  <th className="px-4 py-2.5 text-left">Contact</th>
                  <th className="px-4 py-2.5 text-left">Property</th>
                  <th className="px-4 py-2.5 text-left">Came from</th>
                  <th className="px-4 py-2.5 text-left">Campaign</th>
                  <th className="px-4 py-2.5 text-left">Stage now</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 align-top">
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground text-xs">
                      {formatReportDate(r.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.name}</p>
                      {r.who && (
                        <p className="text-muted-foreground text-xs">{r.who}</p>
                      )}
                    </td>
                    {/* Plain text on purpose: no tel: or mailto: links.
                        This page is for measuring, not for contacting. */}
                    <td className="px-4 py-3">
                      <p>{r.phone ?? '—'}</p>
                      <p className="text-muted-foreground text-xs">{r.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{r.address}</p>
                      <p className="text-muted-foreground text-xs">
                        {[r.postcode, r.situation].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{r.channelLabel}</p>
                      <p className="text-muted-foreground text-xs">
                        {[r.form, r.referrerHost].filter(Boolean).join(' · ')}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p>
                        {[r.campaign, r.advert].filter(Boolean).join(' · ') ||
                          '—'}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {[
                          r.keyword ? `Keyword: ${r.keyword}` : null,
                          r.landingPath,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium text-xs ${STAGE_TONE[r.stage]}`}
                      >
                        {reportStageLabel(r.stage)}
                      </span>
                      {r.lostReason && r.stage === 'lost' && (
                        <p className="mt-1 text-muted-foreground text-xs">
                          {r.lostReason}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
};

export default MarketingReportPage;
