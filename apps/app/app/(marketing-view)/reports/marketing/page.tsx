import { getDashboardRole } from '@/lib/dashboard-role';
import {
  REPORT_WINDOWS,
  filterByChannel,
  parseReportChannel,
  parseReportWindow,
  summariseReport,
} from '@/lib/marketing-report';
import { REPORT_MAX_ROWS, loadReport } from '@/lib/marketing-report-queries';
import { LEAD_CHANNEL_LABELS } from '@repo/analytics/lead-source';
import { DownloadIcon, XIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { DidNotLoad } from '../../../(authenticated)/components/did-not-load';
import { Nothing } from '../../../(authenticated)/components/nothing';
import {
  Page,
  Panel,
  Section,
} from '../../../(authenticated)/components/page-frame';
import {
  BAR_BUTTON,
  buttonStyle,
} from '../../../(authenticated)/components/seller/button-style';
import { Tabs } from '../../../(authenticated)/components/tabs';
import { EnquiryTable, SummaryTable } from './report';

export const metadata: Metadata = {
  title: 'Marketing report — Kept',
  description: 'Every enquiry, the advert it came from, and where it stands.',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const TITLE = 'Marketing report';
const INTRO =
  'Every enquiry, the advert it came from, and where it stands now.';

/** How many of the list to show at a time. */
const STEP = 50;

type Ask = { days: number; channel: string | null; show?: number };

const reportHref = ({ days, channel, show }: Ask) => {
  const params = new URLSearchParams({ days: String(days) });
  if (channel) {
    params.set('channel', channel);
  }
  if (show && show > STEP) {
    params.set('show', String(show));
  }
  return `/reports/marketing?${params.toString()}`;
};

const windowName = (days: number) => (days === 365 ? '1 year' : `${days} days`);

/** A founder has the app's own bar. A marketer has a page and a button. */
function Frame({
  founder,
  download,
  children,
}: { founder: boolean; download: ReactNode; children: ReactNode }) {
  if (founder) {
    return (
      <Page
        title={TITLE}
        width="wide"
        actions={download}
        intro={
          <>
            {INTRO} The{' '}
            <Link
              href="/settings/marketing-access"
              className="font-medium text-link underline underline-offset-4"
            >
              marketers you invite
            </Link>{' '}
            see this same page.
          </>
        }
      >
        {children}
      </Page>
    );
  }
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pt-6 pb-14 md:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl leading-tight md:text-4xl">
            {TITLE}
          </h1>
          <p className="mt-1.5 text-base text-muted-foreground">{INTRO}</p>
        </div>
        {download}
      </div>
      <p className="rounded-2xl bg-warn-tint px-5 py-4 text-warn-ink">
        <strong className="font-semibold">For measuring ads only.</strong> These
        are sellers&rsquo; private details. Kept contacts every seller itself,
        so please do not call, text or email anyone listed here, and do not
        share the list.
      </p>
      {children}
    </main>
  );
}

const MarketingReportPage = async ({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => {
  // The check lives HERE, not only in the layout: a layout is not re-run on
  // every navigation (see lib/dashboard-role.ts, rule 2).
  const role = await getDashboardRole();
  if (!role) {
    notFound();
  }

  const params = await searchParams;
  const days = parseReportWindow(params.days);
  const channel = parseReportChannel(params.channel);
  const show = Math.max(STEP, Number(params.show) || STEP);
  const now = new Date();

  const founder = role === 'founder';
  const { rows, truncated, complete } = await loadReport(days);
  const summary = summariseReport(rows);
  const listed = filterByChannel(rows, channel);
  const more = listed.length - show;

  const file = new URLSearchParams({ days: String(days) });
  if (channel) {
    file.set('channel', channel);
  }

  return (
    <Frame
      founder={founder}
      download={
        listed.length > 0 && (
          // A plain link, not next/link: it is a file to download.
          <a
            href={`/reports/marketing/export?${file.toString()}`}
            className={
              founder ? BAR_BUTTON : `${buttonStyle(false)} flex-none px-4`
            }
          >
            <DownloadIcon aria-hidden className="size-[1.125rem]" />
            <span>
              Download<span className="sr-only"> as a spreadsheet</span>
            </span>
          </a>
        )
      }
    >
      <Tabs
        label="How far back"
        replace
        className="border-b"
        now={String(days)}
        tabs={REPORT_WINDOWS.map((w) => ({
          key: String(w),
          title: windowName(w),
          href: reportHref({ days: w, channel }),
        }))}
      />

      {!complete && (
        <DidNotLoad>
          Where people came from, and their stage, did not load. The enquiries
          below are real.
        </DidNotLoad>
      )}

      {summary.total.enquiries === 0 ? (
        <Nothing
          title={`No enquiries in the last ${windowName(days)}.`}
          hint={days === 365 ? undefined : 'Try a longer time.'}
        />
      ) : (
        <>
          <Section
            title="Where they came from"
            intro="Each enquiry is counted once, at the stage it is at today. Choose one to list only its enquiries."
          >
            <SummaryTable
              heading="Source"
              lines={summary.channels}
              total={summary.total}
              linkTo={(l) =>
                l.channel ? reportHref({ days, channel: l.channel }) : null
              }
            />
            <Panel className="flex flex-col gap-2 bg-transparent text-muted-foreground text-sm shadow-none">
              <p>
                <strong className="text-foreground">Meta ads:</strong> an advert
                with a tagged link, or a form filled in on Facebook or
                Instagram.
              </p>
              <p>
                <strong className="text-foreground">
                  Facebook / Instagram:
                </strong>{' '}
                a click with no tag on its link. It could be an advert or a
                post. They look the same.
              </p>
              <p>
                <strong className="text-foreground">Not recorded:</strong> it
                did not come through the website or a Facebook form, or it came
                before November 2026, when we began to save this.
              </p>
            </Panel>
          </Section>

          {summary.adverts.length > 0 && (
            <Section
              title="Which advert"
              intro="Only the enquiries that name a campaign. An advert’s name comes from the tag on its link (utm_content). A Google campaign with no tag shows as its number."
            >
              <SummaryTable
                heading="Campaign and advert"
                lines={summary.adverts}
              />
            </Section>
          )}

          <Section
            title={`${listed.length} ${listed.length === 1 ? 'enquiry' : 'enquiries'}`}
            intro={
              truncated
                ? `Only the newest ${REPORT_MAX_ROWS} are here. Choose a shorter time to see them all.`
                : 'Newest first.'
            }
            side={
              channel && (
                <Link
                  href={reportHref({ days, channel: null })}
                  replace
                  scroll={false}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent pr-3 pl-4 font-medium text-sm hover:bg-secondary"
                >
                  {LEAD_CHANNEL_LABELS[channel]}
                  <XIcon
                    aria-label="Take off"
                    className="size-4 text-muted-foreground"
                  />
                </Link>
              )
            }
          >
            {listed.length === 0 ? (
              <Nothing title="None from there." />
            ) : (
              <EnquiryTable rows={listed.slice(0, show)} now={now} />
            )}
            {more > 0 && (
              <Link
                href={reportHref({ days, channel, show: show + STEP * 2 })}
                replace
                scroll={false}
                className={`${buttonStyle(false)} w-full`}
              >
                Show more ({more} left)
              </Link>
            )}
          </Section>
        </>
      )}
    </Frame>
  );
};

export default MarketingReportPage;
