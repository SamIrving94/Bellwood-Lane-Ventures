import type { OfferDue } from '@/lib/home-queries';
import { homeGroups } from '@/lib/needs-you';
import type { NeedsYou } from '@/lib/needs-you-queries';
import { loadSellerCards, loadUnknownCards } from '@/lib/seller-cards';
import {
  ChevronRightIcon,
  HourglassIcon,
  type LucideIcon,
  SendIcon,
} from 'lucide-react';
import Link from 'next/link';
import { DidNotLoad } from '../did-not-load';
import { AllDone, FirstDay } from './all-done';
import { type ListGroup, type ListRow, NeedList } from './need-list';

/**
 * Everyone who needs a person now, in the order to deal with them. When it
 * is empty the day's chasing is done, and it says so.
 */

function BigRow({
  href,
  icon: Icon,
  title,
  hint,
}: { href: string; icon: LucideIcon; title: string; hint: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-3.5 outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon aria-hidden className="size-[1.125rem]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-base leading-snug">
          {title}
        </span>
        <span className="block truncate text-muted-foreground text-sm leading-snug">
          {hint}
        </span>
      </span>
      <ChevronRightIcon
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground"
      />
    </Link>
  );
}

const PANEL = 'overflow-hidden rounded-2xl border bg-card shadow-xs';

export async function SellerList({
  needs,
  offers,
  firstDay,
  now,
}: {
  needs: NeedsYou;
  offers: OfferDue[];
  /** No seller has ever been in the app. */
  firstDay: boolean;
  now: Date;
}) {
  const { groups, quiet } = homeGroups(needs.items);
  const [cards, numbers] = await Promise.all([
    loadSellerCards(
      groups.flatMap((g) => g.items),
      now
    ),
    loadUnknownCards(needs.unknown, now),
  ]);
  const cardOf = new Map(cards.map((c) => [c.dealId, c]));
  const list: ListGroup[] = groups.map((g) => ({
    key: g.kind,
    label: g.label,
    rows: g.items.flatMap((need): ListRow[] => {
      const seller = cardOf.get(need.card.id);
      return seller ? [{ type: 'seller', id: need.card.id, seller }] : [];
    }),
  }));

  // A number we do not know still got in touch, so it sits with the others.
  if (numbers.length > 0) {
    let wrote = list.find((g) => g.key === 'wrote');
    if (!wrote) {
      wrote = { key: 'wrote', label: 'They got in touch', rows: [] };
      list.unshift(wrote);
    }
    const at = new Map([
      ...needs.items.map((n) => [n.card.id, n.at?.getTime() ?? 0] as const),
      ...needs.unknown.map((n) => [n.threadId, n.at.getTime()] as const),
    ]);
    wrote.rows = [
      ...wrote.rows,
      ...numbers.map(
        (number): ListRow => ({ type: 'number', id: number.threadId, number })
      ),
    ].sort((a, b) => (at.get(b.id) ?? 0) - (at.get(a.id) ?? 0));
  }

  const nobodyLeft = needs.complete && quiet === 0;
  return (
    <div data-tour="home-list">
      {!needs.complete && (
        <div className="pb-7">
          <DidNotLoad />
        </div>
      )}
      <NeedList
        groups={list}
        empty={
          nobodyLeft &&
          (firstDay ? (
            <FirstDay />
          ) : (
            <AllDone next={needs.booked[0]} now={now} />
          ))
        }
      />
      {quiet > 0 && (
        <section className="pb-7">
          <h2 className="pb-2.5 font-semibold text-base">Catch up</h2>
          <div className={PANEL}>
            <BigRow
              href="/catch-up"
              icon={HourglassIcon}
              title={`${quiet} sellers went quiet`}
              hint="Go through them one at a time"
            />
          </div>
        </section>
      )}
      {offers.length > 0 && (
        <section className="pb-7">
          <h2 className="pb-2.5 font-semibold text-base">Offers to send</h2>
          <div className={`${PANEL} divide-y`}>
            {offers.map((o) => (
              <BigRow
                key={o.quoteId}
                href={`/quotes/${o.quoteId}`}
                icon={SendIcon}
                title={o.address}
                hint={`${o.due}. ${o.who}`}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
