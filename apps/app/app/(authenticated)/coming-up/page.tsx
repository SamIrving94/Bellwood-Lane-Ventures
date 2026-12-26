import type { Booked } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { isAnyTime } from '@/lib/pipeline-stages';
import { cardName } from '@/lib/seller-people';
import { shortDay, ukAt, ukClock, ukDay, ukDayTitle } from '@/lib/uk-time';
import { auth } from '@repo/auth/server';
import { outwardCode } from '@repo/push/message';
import { ChevronRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DidNotLoad } from '../components/did-not-load';
import { Page, Panel, Section } from '../components/page-frame';
import { SellerLink } from '../components/person/seller-link';
import { buttonStyle } from '../components/seller/button-style';

export const metadata: Metadata = {
  title: 'Coming up — Kept',
  description: 'Every seller with a day booked, day by day.',
};

export const dynamic = 'force-dynamic';

/** The time that was agreed. The app's own follow-ups have a day, no clock. */
const clock = ({ card, at }: Booked): string =>
  isAnyTime(card.nextStepNote) ? 'Any time' : ukClock(at);

function BookedRow({ booked }: { booked: Booked }) {
  const { card } = booked;
  const place = outwardCode(card.postcode);
  return (
    <li>
      <SellerLink
        dealId={card.id}
        name={cardName(card)}
        className="@container flex items-center gap-3 px-4 py-3 outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
      >
        <span className="flex min-w-0 flex-1 @max-[17rem]:flex-col gap-x-3">
          <span className="w-19 shrink-0 text-base text-muted-foreground tabular-nums leading-snug">
            {clock(booked)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="truncate font-medium text-base leading-snug">
                {cardName(card)}
              </span>
              {place && (
                <span className="shrink-0 text-muted-foreground text-sm">
                  {place}
                </span>
              )}
            </span>
            <span className="block truncate text-muted-foreground text-sm leading-snug">
              {card.nextStepNote ?? 'Call'}
            </span>
          </span>
        </span>
        <ChevronRightIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
      </SellerLink>
    </li>
  );
}

/** One heading for each day, soonest first, timed calls before "Any time". */
function byDay(booked: Booked[]): [string, Booked[]][] {
  const days = new Map<string, Booked[]>();
  for (const b of booked) {
    const day = ukDay(b.at);
    days.set(day, [...(days.get(day) ?? []), b]);
  }
  return [...days].map(([day, list]) => [
    day,
    list.sort(
      (a, b) =>
        Number(isAnyTime(a.card.nextStepNote)) -
        Number(isAnyTime(b.card.nextStepNote))
    ),
  ]);
}

/**
 * The diary behind "Coming up" on Home: who is booked on which day. They are
 * off the list until then, so this is the one place to see a week ahead.
 */
const ComingUpPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const now = new Date();
  const { booked, complete } = await loadNeedsYou();
  const tomorrow = ukDay(ukAt(now, 1, 12));
  return (
    <Page
      title="Coming up"
      intro="Each seller joins your list on Home on their day."
      back={{ title: 'Home', url: '/' }}
      width="text"
    >
      {!complete && <DidNotLoad />}
      {byDay(booked).map(([day, list]) => {
        const [{ at }] = list;
        return (
          <Section
            key={day}
            title={day === tomorrow ? 'Tomorrow' : ukDayTitle(at, now)}
            side={
              day === tomorrow && (
                <span className="text-base text-muted-foreground">
                  {shortDay(at, now)}
                </span>
              )
            }
          >
            <Panel flush>
              <ul className="divide-y">
                {list.map((b) => (
                  <BookedRow key={b.card.id} booked={b} />
                ))}
              </ul>
            </Panel>
          </Section>
        );
      })}
      {booked.length === 0 && complete && (
        <Panel className="flex flex-col items-center gap-1 px-5 py-8 text-center">
          <p className="font-semibold text-lg">Nobody is booked yet.</p>
          <p className="max-w-md text-base text-muted-foreground">
            Tap Done on a seller and pick the day you talk next. They show here
            until then.
          </p>
          <Link href="/" className={`${buttonStyle(true)} mt-4 px-5`}>
            Back to Home
          </Link>
        </Panel>
      )}
    </Page>
  );
};

export default ComingUpPage;
