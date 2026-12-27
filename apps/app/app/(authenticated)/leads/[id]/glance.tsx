import { pounds } from '@/lib/money';
import { listingSays, noticeOf, underOffer } from '@/lib/scout-facts';
import {
  VERDICTS,
  bag,
  factsLine,
  foundAs,
  number,
  priceStory,
  risksOf,
  whyLook,
} from '@/lib/scout-words';
import { together } from '@/lib/words';
import type { ScoutLead } from '@repo/database/generated/client';
import { cn } from '@repo/design-system/lib/utils';
import { QuoteIcon, TriangleAlertIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { OpenRowLink } from '../../components/open-row-link';
import { Panel } from '../../components/page-frame';
import { Score } from '../components/home-card';

/**
 * The home in ten seconds: what they ask, what it is, why it is worth a look,
 * and what could be wrong with it.
 */

const capital = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** A reason to look is not always good news ("Planning refused"): no tick. */
function Line({
  look = false,
  children,
}: { look?: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      {look ? (
        <TriangleAlertIcon
          aria-hidden
          className="mt-1 size-4 shrink-0 text-warn-ink"
        />
      ) : (
        <span
          aria-hidden
          className="mx-[0.3125rem] mt-[0.5625rem] size-1.5 shrink-0 rounded-full bg-good-ink"
        />
      )}
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {look && <span className="sr-only">Check: </span>}
        {children}
      </span>
    </li>
  );
}

function Push({ rawPayload }: { rawPayload: unknown }) {
  const { push } = listingSays(rawPayload);
  return push ? (
    <figure className="flex items-start gap-2.5 rounded-xl bg-muted/60 px-4 py-3">
      <QuoteIcon
        aria-hidden
        className="mt-1 size-4 shrink-0 text-muted-foreground"
      />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <figcaption className="font-medium">
          {push.strong
            ? 'The listing says they need to sell'
            : 'The listing hints that they need to sell'}
        </figcaption>
        {push.quote ? (
          <blockquote className="text-muted-foreground">
            “{push.quote}”
          </blockquote>
        ) : (
          <p className="text-muted-foreground">{push.signs}</p>
        )}
      </div>
    </figure>
  ) : null;
}

export function Glance({ home }: { home: ScoutLead }) {
  const raw = home.rawPayload;
  const price = number(bag(bag(raw).propertyData).pricePence);
  const story = priceStory(raw);
  const facts = factsLine(raw);
  const why = whyLook(home).filter((w) => price || w !== foundAs(home));
  const checks = risksOf(raw).map(capital);
  const bare = !price && !facts && why.length === 0 && !noticeOf(raw);
  return (
    <Panel className="flex flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p
            className={cn(
              'font-semibold tabular-nums leading-tight',
              price ? 'text-2xl' : 'text-xl'
            )}
          >
            {price ? pounds(price) : foundAs(home)}
          </p>
          <Score
            score={home.leadScore}
            verdict={
              VERDICTS[home.verdict] ?? { word: home.verdict, tone: 'quiet' }
            }
          />
        </div>
        {story && (
          <p className="mt-0.5 text-muted-foreground tabular-nums">{story}</p>
        )}
        {facts && <p className="mt-1">{together(facts)}</p>}
      </div>
      {underOffer(raw) && (
        <p className="rounded-xl border border-warn-line bg-warn-soft px-4 py-3 font-medium">
          It has a buyer already. The listing says “sold subject to contract”.
        </p>
      )}
      {(why.length > 0 || checks.length > 0) && (
        <ul className="flex flex-col gap-1.5">
          {why.map((words) => (
            <Line key={words}>{words}</Line>
          ))}
          {checks.map((words) => (
            <Line key={words} look>
              {words}
            </Line>
          ))}
        </ul>
      )}
      <Push rawPayload={raw} />
      {bare && (
        <p className="text-muted-foreground">
          We only have the address for this one.{' '}
          <OpenRowLink
            to="look-up"
            className="font-medium text-link underline underline-offset-4"
          >
            Look it up
          </OpenRowLink>
        </p>
      )}
    </Panel>
  );
}
