import type { OfferDue } from '@/lib/home-queries';
import { homeGroups } from '@/lib/needs-you';
import type { NeedsYou } from '@/lib/needs-you-queries';
import { loadSellerCards, loadUnknownCards } from '@/lib/seller-cards';
import { ukFuture } from '@/lib/uk-time';
import { firstName } from '@repo/push/message';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { DidNotLoad } from '../did-not-load';
import { SellerCard } from '../seller/seller-card';
import { UnknownCard } from './unknown-card';

/**
 * Everyone who needs a person now, in the order to deal with them. When it
 * is empty the day's chasing is done, and it says so.
 */

/** This many of a group show. The rest are one tap away. */
const SHOW = 5;

type Row = { key: string; at: Date | null; node: ReactNode };

function Group({ label, rows }: { label: string; rows: Row[] }) {
  const rest = rows.slice(SHOW);
  return (
    <section>
      <h2 className="mb-2.5 font-semibold text-base text-muted-foreground">
        {label}
      </h2>
      <ul className="grid gap-3">
        {rows.slice(0, SHOW).map((r) => (
          <li key={r.key}>{r.node}</li>
        ))}
      </ul>
      {rest.length > 0 && (
        <details className="group mt-3">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center gap-2 rounded-2xl border bg-card px-4 font-medium [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show {rest.length} more</span>
            <span className="hidden group-open:inline">Show fewer</span>
            <ChevronDownIcon
              aria-hidden
              className="h-5 w-5 text-muted-foreground transition group-open:rotate-180"
            />
          </summary>
          <ul className="mt-3 grid gap-3">
            {rest.map((r) => (
              <li key={r.key}>{r.node}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function BigRow({
  href,
  title,
  hint,
}: { href: string; title: string; hint?: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-4 py-3 transition active:bg-accent md:hover:bg-accent"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-lg leading-tight">
          {title}
        </span>
        {hint && (
          <span className="mt-0.5 block text-base text-muted-foreground">
            {hint}
          </span>
        )}
      </span>
      <ChevronRightIcon
        aria-hidden
        className="h-5 w-5 shrink-0 text-muted-foreground"
      />
    </Link>
  );
}

function AllDone({ needs, now }: { needs: NeedsYou; now: Date }) {
  const next = needs.soon[0];
  return (
    <section className="flex flex-col items-center gap-1.5 py-6 text-center">
      <span className="mb-2 flex h-20 w-20 items-center justify-center rounded-full bg-accent text-primary">
        <CheckIcon aria-hidden className="h-10 w-10" />
      </span>
      <p className="font-semibold text-lg">Nobody is waiting on you.</p>
      {next && (
        <p className="text-base text-muted-foreground">
          Next: {firstName(next.card.sellerName) ?? next.card.address},{' '}
          {ukFuture(next.at, now)}.
        </p>
      )}
    </section>
  );
}

export async function SellerList({
  needs,
  offers,
  now,
}: { needs: NeedsYou; offers: OfferDue[]; now: Date }) {
  const { groups, quiet } = homeGroups(needs.items);
  const [cards, unknown] = await Promise.all([
    loadSellerCards(
      groups.flatMap((g) => g.items),
      now
    ),
    loadUnknownCards(needs.unknown, now),
  ]);
  const cardOf = new Map(cards.map((c) => [c.dealId, c]));
  const rowsOf = (kind: string): Row[] =>
    (groups.find((g) => g.kind === kind)?.items ?? []).flatMap((need) => {
      const seller = cardOf.get(need.card.id);
      return seller
        ? [
            {
              key: need.card.id,
              at: need.at,
              node: <SellerCard seller={seller} />,
            },
          ]
        : [];
    });
  // A number we do not know still got in touch, so it sits with the others.
  const inTouch: Row[] = [
    ...rowsOf('wrote'),
    ...unknown.map((n, i) => ({
      key: n.threadId,
      at: needs.unknown[i].at,
      node: <UnknownCard number={n} />,
    })),
  ].sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));

  return (
    <div className="flex flex-col gap-7" data-tour="home-list">
      {!needs.complete && <DidNotLoad />}
      {needs.count === 0 && needs.complete && (
        <AllDone needs={needs} now={now} />
      )}
      {inTouch.length > 0 && <Group label="They got in touch" rows={inTouch} />}
      {groups
        .filter((g) => g.kind !== 'wrote')
        .map((g) => (
          <Group key={g.kind} label={g.label} rows={rowsOf(g.kind)} />
        ))}
      {offers.length > 0 && (
        <Group
          label="Offers to send"
          rows={offers.map((o) => ({
            key: o.quoteId,
            at: null,
            node: (
              <BigRow
                href={`/quotes/${o.quoteId}`}
                title={o.address}
                hint={`${o.due}. ${o.who}`}
              />
            ),
          }))}
        />
      )}
      {quiet > 0 && (
        <BigRow
          href="/catch-up"
          title={`${quiet} sellers went quiet`}
          hint="Go through them one at a time."
        />
      )}
      {needs.later > 0 && (
        <Link
          href="/pipeline"
          className="flex min-h-12 items-center gap-2 rounded-2xl bg-secondary px-4 py-3 text-base"
        >
          <span className="flex-1">
            {needs.later === 1
              ? '1 seller is booked for later'
              : `${needs.later} sellers are booked for later`}
          </span>
          <ChevronRightIcon
            aria-hidden
            className="h-5 w-5 shrink-0 text-muted-foreground"
          />
        </Link>
      )}
    </div>
  );
}
