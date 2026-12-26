import { pounds } from '@/lib/money';
import {
  type ClosedCard,
  loadClosed,
  loadNotNow,
} from '@/lib/pipeline-queries';
import { cardName } from '@/lib/seller-people';
import { shortDay, ukDay, ukDayTitle, ukMonth } from '@/lib/uk-time';
import { firstName, outwardCode } from '@repo/push/message';
import { ChevronRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Panel, Section } from '../../components/page-frame';
import { SellerLink } from '../../components/person/seller-link';
import { ShowMore } from '../../components/show-more';
import { OffBoardMenu } from './closed-menu';

/** Sellers who are not on the board: parked for later, lost, or done. */

function SellerRow({
  dealId,
  name,
  place,
  line,
  now = false,
  side,
  menu,
}: {
  dealId: string;
  name: string;
  place: string | null;
  line: string;
  /** There is something to do about it today. */
  now?: boolean;
  side?: string;
  menu?: ReactNode;
}) {
  return (
    <li className="relative flex items-center not-first:border-t">
      <SellerLink
        dealId={dealId}
        name={name}
        tab="details"
        className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 py-3 pr-1 pl-4 outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
      >
        {/* With large text the day goes under the name, not over it. */}
        <span className="min-w-[min(100%,9rem)] flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate font-semibold text-base leading-snug">
              {name}
            </span>
            {place && (
              <span className="shrink-0 text-muted-foreground text-sm">
                {place}
              </span>
            )}
          </span>
          <span
            className={
              now
                ? 'flex items-baseline gap-2 font-medium text-sm leading-snug'
                : 'block text-muted-foreground text-sm leading-snug'
            }
          >
            {now && (
              <span
                aria-hidden
                className="-translate-y-px size-2 shrink-0 rounded-full bg-warn"
              />
            )}
            {line}
          </span>
        </span>
        {side && (
          <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
            {side}
          </span>
        )}
      </SellerLink>
      <span className="flex w-13 shrink-0 justify-center">
        {menu || (
          <ChevronRightIcon
            aria-hidden
            className="size-4 text-muted-foreground"
          />
        )}
      </span>
    </li>
  );
}

const Nobody = ({ title, children }: { title: string; children: string }) => (
  <Panel className="flex flex-col gap-1 px-5 py-8 text-center">
    <p className="font-semibold text-lg">{title}</p>
    <p className="mx-auto max-w-md text-base text-muted-foreground">
      {children}
    </p>
  </Panel>
);

const LIST = 'overflow-hidden rounded-2xl border bg-card shadow-xs';

/** Not ready yet. Soonest first, each with the day we ask again. */
export async function NotNow() {
  const now = new Date();
  const cards = await loadNotNow();
  if (cards.length === 0) {
    return (
      <Nobody title="Nobody is waiting for later.">
        When a seller is not ready yet, tap Not now on them. They come back to
        your list on the day you pick.
      </Nobody>
    );
  }
  return (
    <ShowMore first={30} what="sellers" className={LIST}>
      {cards.map((c) => {
        // Their day has come, whatever the hour: the same as Home's list.
        const due = !c.nextStepAt || ukDay(c.nextStepAt) <= ukDay(now);
        const name = cardName(c);
        return (
          <SellerRow
            key={c.id}
            dealId={c.id}
            name={name}
            place={outwardCode(c.postcode)}
            now={due}
            line={
              c.nextStepAt && !due
                ? `We ask again on ${ukDayTitle(c.nextStepAt, now)}`
                : 'Time to ask again'
            }
            menu={
              <OffBoardMenu
                parked
                name={name}
                seller={{
                  dealId: c.id,
                  first: firstName(c.sellerName),
                  phone: null,
                  keep: null,
                  waiting: false,
                }}
              />
            }
          />
        );
      })}
    </ShowMore>
  );
}

const ending = (card: ClosedCard): string => {
  if (card.status !== 'completed') {
    return card.lostReason ?? 'Closed';
  }
  return card.paidPence
    ? `Sale completed, ${pounds(card.paidPence)}`
    : 'Sale completed';
};

/** How each one ended, newest first, a month at a time. */
export async function LostAndDone() {
  const now = new Date();
  const cards = await loadClosed();
  if (cards.length === 0) {
    return (
      <Nobody title="Nobody here yet.">
        Sellers land here when a sale completes, or when you close them.
      </Nobody>
    );
  }
  const months = new Map<string, ClosedCard[]>();
  for (const card of cards) {
    const month = ukMonth(card.stageEnteredAt, now);
    months.set(month, [...(months.get(month) ?? []), card]);
  }
  return (
    <>
      {[...months].map(([month, list]) => (
        <Section
          key={month}
          title={month}
          side={
            <span className="text-base text-muted-foreground tabular-nums">
              {list.length}
            </span>
          }
        >
          <ShowMore first={20} what="sellers" className={LIST}>
            {list.map((c) => {
              const name = cardName(c);
              return (
                <SellerRow
                  key={c.id}
                  dealId={c.id}
                  name={name}
                  place={outwardCode(c.postcode)}
                  line={ending(c)}
                  side={shortDay(c.stageEnteredAt, now)}
                  menu={
                    c.status !== 'completed' && (
                      <OffBoardMenu
                        name={name}
                        reason={c.lostReason}
                        seller={{
                          dealId: c.id,
                          first: firstName(c.sellerName),
                          phone: null,
                          keep: null,
                          waiting: false,
                        }}
                      />
                    )
                  }
                />
              );
            })}
          </ShowMore>
        </Section>
      ))}
    </>
  );
}
