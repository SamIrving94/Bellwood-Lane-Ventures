import type { Appraisal } from '@/lib/appraisal';
import { type AppraisalRow, loadAppraisals } from '@/lib/appraisal-queries';
import { aboutPounds } from '@/lib/money';
import { signedInOnly } from '@/lib/signed-in';
import { ukPast } from '@/lib/uk-time';
import { ChevronRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Nothing } from '../components/nothing';
import { PAGE_TABS, Page, Panel } from '../components/page-frame';
import { Tabs } from '../components/tabs';
import { Pill } from '../components/tone';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Appraisals — Kept',
};

/**
 * A long look at one home: what it is worth, what could go wrong, and the
 * most to pay. A job writes them each morning for the strongest scouted homes
 * and the auction lots coming up (apps/api/app/cron/deep-appraisal). Each is a
 * to-do until somebody has read it.
 */
const AppraisalsPage = async ({
  searchParams,
}: { searchParams: Promise<{ tab?: string }> }) => {
  await signedInOnly();
  const read = (await searchParams).tab === 'read';
  const now = new Date();
  const { rows, waiting } = await loadAppraisals(read, now);

  return (
    <Page
      title="Appraisals"
      intro="A long look at the strongest homes and the auction lots coming up. New ones are written every morning at 8:30."
    >
      <Tabs
        label="Appraisals"
        now={read ? 'read' : 'open'}
        replace
        className={PAGE_TABS}
        tabs={[
          {
            key: 'open',
            title: 'To read',
            href: '/appraisals',
            count: waiting,
          },
          { key: 'read', title: 'Read', href: '/appraisals?tab=read' },
        ]}
      />
      {rows.length === 0 ? (
        <Nothing
          title={read ? 'None read yet.' : 'Nothing to read.'}
          hint={
            read
              ? 'When you have read one, it moves here.'
              : 'The next ones come after 8:30 tomorrow morning, if any homes are strong enough.'
          }
        />
      ) : (
        <Panel flush>
          <ul>
            {rows.map((row) => (
              <li
                key={row.id}
                data-tour="row"
                className="border-t first:border-t-0"
              >
                <Row row={row} now={now} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Page>
  );
};

export default AppraisalsPage;

const figures = ({ worth, bid }: Appraisal) =>
  bid
    ? `Worth about ${aboutPounds(worth)}. Bid up to ${aboutPounds(bid.most)}.`
    : `Worth about ${aboutPounds(worth)}.`;

function Row({ row, now }: { row: AppraisalRow; now: Date }) {
  const { appraisal: a } = row;
  return (
    <Link
      href={`/appraisals/${row.id}`}
      className="flex items-center gap-4 px-5 py-4 outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
    >
      <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="font-semibold">
            {a ? `${a.address}, ${a.postcode}` : row.home}
          </span>
          <span className="whitespace-nowrap text-muted-foreground text-sm">
            {ukPast(row.at, now)}
          </span>
        </span>
        {a ? (
          <>
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Pill tone={a.verdict.tone}>{a.verdict.word}</Pill>
              <span>{figures(a)}</span>
            </span>
            {a.headline && (
              <span className="mt-1.5 block text-muted-foreground text-sm">
                {a.headline}
              </span>
            )}
          </>
        ) : (
          <span className="mt-1 block text-muted-foreground">
            It was not finished, so there is nothing to read.
          </span>
        )}
      </span>
      <ChevronRightIcon
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground"
      />
    </Link>
  );
}
