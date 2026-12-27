import type { Appraisal } from '@/lib/appraisal';
import { loadAppraisal } from '@/lib/appraisal-queries';
import { aboutPounds } from '@/lib/money';
import { signedInOnly } from '@/lib/signed-in';
import { ukOn } from '@/lib/uk-time';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Nothing } from '../../components/nothing';
import { OutsideLink } from '../../components/outside-link';
import { Page, Panel, Section } from '../../components/page-frame';
import { buttonStyle } from '../../components/seller/button-style';
import { Note, Pill } from '../../components/tone';
import { ReadIt } from './read-it';
import { Rows } from './rows';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'An appraisal — Kept',
};

/**
 * One appraisal: the answer, what has to be settled first, and what to do.
 * How it got there is folded away underneath. For the founders only.
 */
const AppraisalPage = async ({
  params,
}: { params: Promise<{ id: string }> }) => {
  await signedInOnly();
  const now = new Date();
  const row = await loadAppraisal((await params).id, now);
  if (!row) {
    notFound();
  }
  const a = row.appraisal;
  return (
    <Page
      title={a?.address ?? row.home}
      intro={a && [a.postcode, a.what].filter(Boolean).join('. ')}
      back={{ title: 'Appraisals', url: '/appraisals' }}
      actions={<ReadIt id={row.id} status={row.read ? 'completed' : 'open'} />}
      width="text"
      className="gap-8"
    >
      {a ? (
        <>
          <Answer a={a} />
          <First a={a} />
          <Rows a={a} />
          <p className="text-muted-foreground text-sm">
            Written {ukOn(row.at, now)} by AI, from sold prices and public
            records. Check anything you will rely on.
          </p>
        </>
      ) : (
        <Nothing
          title="It was not finished."
          hint="The app started this one and could not write it. The home may still be on Scout."
        />
      )}
    </Page>
  );
};

export default AppraisalPage;

function Figure({
  label,
  pence,
  hint,
}: { label: string; pence: number; hint?: string | null }) {
  return (
    <div className="@min-[28rem]:block flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="@min-[28rem]:mt-0.5 @min-[28rem]:text-left text-right">
        <span className="block whitespace-nowrap font-semibold @min-[28rem]:text-2xl text-xl tabular-nums leading-tight">
          {aboutPounds(pence)}
        </span>
        {hint && (
          <span className="block text-muted-foreground text-sm">{hint}</span>
        )}
      </dd>
    </div>
  );
}

function Answer({ a }: { a: Appraisal }) {
  const { bid, range, verdict } = a;
  return (
    <Panel className="flex flex-col gap-5">
      <Note tone={verdict.tone} title={verdict.word}>
        {a.headline}
      </Note>
      <div className="@container">
        <dl className="grid @min-[28rem]:grid-cols-3 @min-[28rem]:gap-4 gap-2.5">
          <Figure label="Worth about" pence={a.worth} />
          {bid && (
            <Figure
              label="Do not go over"
              pence={bid.most}
              hint={
                bid.chance === null ? null : `${bid.chance}% chance to win it`
              }
            />
          )}
          {bid?.aim && <Figure label="Aim for" pence={bid.aim} />}
        </dl>
        {range && (
          <p className="mt-3 text-muted-foreground text-sm">
            It thinks {aboutPounds(range.low)} to {aboutPounds(range.high)} is
            likely.
          </p>
        )}
      </div>
      {a.why && <p>{a.why}</p>}
      {a.shaky && (
        <Note tone="warn" title="Look at the sold homes yourself first">
          Its highest and lowest figures are far apart, so do not make an offer
          on this alone.
        </Note>
      )}
      <Links a={a} />
    </Panel>
  );
}

function Links({ a: { homeId, listing } }: { a: Appraisal }) {
  const style = `${buttonStyle(false)} px-4 sm:flex-none`;
  return homeId || listing ? (
    <div className="flex flex-wrap gap-2">
      {homeId && (
        <Link href={`/leads/${homeId}`} className={style}>
          Open it on Scout
        </Link>
      )}
      {listing && (
        <OutsideLink href={listing} className={style}>
          Open the listing
        </OutsideLink>
      )}
    </div>
  ) : null;
}

/** What could stop us, then the jobs, the ones that must be done first. */
function First({ a: { stop, first } }: { a: Appraisal }) {
  if (stop.length === 0 && first.length === 0) {
    return null;
  }
  return (
    <Section title="Before you bid">
      {stop.length > 0 && (
        <Note tone="bad" title="This could stop us">
          <ul className="list-disc space-y-1 pl-5">
            {stop.map((words) => (
              <li key={words}>{words}</li>
            ))}
          </ul>
        </Note>
      )}
      {first.length > 0 && (
        <Panel flush>
          <ul>
            {first.map((job) => (
              <li
                key={job.words}
                className="flex items-start justify-between gap-4 border-t px-5 py-3.5 first:border-t-0"
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {job.words}
                  {job.by && (
                    <span className="block text-muted-foreground text-sm">
                      {job.by}
                    </span>
                  )}
                </span>
                {job.must && <Pill tone="warn">Must do</Pill>}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Section>
  );
}
