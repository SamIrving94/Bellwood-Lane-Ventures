import type { HomeWorth, Valued } from '@/lib/scout-worth';
import { ChevronRightIcon, TriangleAlertIcon } from 'lucide-react';
import Link from 'next/link';
import { OpenRowLink } from '../../components/open-row-link';
import { Panel, Section } from '../../components/page-frame';
import { Note } from '../../components/tone';
import { PricePicture } from './price-picture';
import { WorkItOut } from './work-it-out';

/**
 * What we think it is worth, beside what they ask and what we would offer.
 * The answer first, then what to check before trusting it. All of it is for
 * the founders: a figure never goes to a seller until a person sends it.
 */

/** The folded row with the sales in it, further down the page. */
export const SOLD_ROW = 'sold-nearby';

function Checks({ checks }: { checks: string[] }) {
  return (
    <div>
      <h3 className="font-semibold text-base">Check before you trust it</h3>
      <ul className="mt-1.5 flex flex-col gap-2">
        {checks.map((words) => (
          <li key={words} className="flex items-start gap-2.5 text-sm">
            <TriangleAlertIcon
              aria-hidden
              className="mt-1 size-4 shrink-0 text-warn-ink"
            />
            {words}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Answer({ worth }: { worth: Valued }) {
  const { verdict, checks, notes } = worth;
  return (
    <>
      <PricePicture {...worth} />
      <Note title={verdict.title} tone={verdict.tone}>
        {verdict.words}
      </Note>
      {checks.length > 0 && <Checks checks={checks} />}
      {notes.map((words) => (
        <p key={words} className="text-sm">
          {words}
        </p>
      ))}
    </>
  );
}

function Body({ id, worth }: { id: string; worth: HomeWorth }) {
  switch (worth.kind) {
    case 'valued':
      return <Answer worth={worth} />;
    case 'rough':
      return (
        <>
          <PricePicture {...worth} whose="PropertyData" />
          <Note title="This is only a quick estimate" tone="warn">
            It is PropertyData's own, and it does not look at this home. Ours
            looks at the homes sold nearby.
          </Note>
          <WorkItOut id={id} />
        </>
      );
    case 'none':
      return (
        <>
          <Note title="No figure for this one" tone="warn">
            {worth.why}
          </Note>
          {worth.tried.length > 0 && (
            <div className="text-sm">
              <h3 className="font-semibold text-base">Where we looked</h3>
              <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                {worth.tried.map((words) => (
                  <li key={words}>{words}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      );
    case 'groundless':
      return (
        <>
          <Note title="The old figure is not safe to use" tone="warn">
            No sold homes stand behind it, so we have taken it off this page.
          </Note>
          <WorkItOut id={id} />
        </>
      );
    default:
      return (
        <>
          <p className="max-w-prose">
            Nobody has worked this one out yet. Kept looks at the homes sold
            nearby, then says what it is worth and what we could offer.
          </p>
          <WorkItOut id={id} />
          <p className="text-muted-foreground text-sm">
            It uses about 22 PropertyData credits.
          </p>
        </>
      );
  }
}

export function WorthSection({
  id,
  worth,
  appraisal,
}: {
  id: string;
  worth: HomeWorth;
  /** The long look at this home, if one was ever written. */
  appraisal: string | null;
}) {
  const done = worth.kind === 'valued' || worth.kind === 'none';
  return (
    <Section title="What it is worth">
      <Panel className="flex flex-col gap-5">
        <Body id={id} worth={worth} />
        {done && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t pt-3">
            <p className="min-w-0 flex-1 basis-64 text-muted-foreground text-sm">
              {worth.kind === 'valued' && (
                <>
                  {worth.sure}{' '}
                  <OpenRowLink
                    to={SOLD_ROW}
                    className="font-medium text-link underline underline-offset-4"
                  >
                    See them
                  </OpenRowLink>
                  {'. '}
                </>
              )}
              {worth.day &&
                `${worth.kind === 'none' ? 'Last looked' : 'Worked out'} on ${worth.day}.`}
            </p>
            <WorkItOut id={id} again />
          </div>
        )}
        {appraisal && (
          <Link
            href={`/appraisals/${appraisal}`}
            className="-mx-5 -mb-5 flex min-h-14 items-center justify-between gap-4 rounded-b-2xl border-t px-5 font-semibold outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
          >
            Read the long look at this home
            <ChevronRightIcon
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground"
            />
          </Link>
        )}
      </Panel>
    </Section>
  );
}
