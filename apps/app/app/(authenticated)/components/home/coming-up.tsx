import type { Booked } from '@/lib/needs-you';
import { cardName } from '@/lib/seller-people';
import { ukFuture } from '@/lib/uk-time';
import { ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import { SellerLink } from '../person/seller-link';

const capital = (words: string) =>
  `${words.charAt(0).toUpperCase()}${words.slice(1)}`;

/** Who is booked next. Nothing to do yet: they join the list on their day. */
export function ComingUp({
  soon,
  later,
  now,
}: { soon: Booked[]; later: number; now: Date }) {
  if (soon.length === 0) {
    return null;
  }
  return (
    <section>
      <h2 className="pb-2.5 font-semibold text-base">Coming up</h2>
      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <ul className="divide-y">
          {soon.map(({ card, at }) => (
            <li key={card.id}>
              <SellerLink
                dealId={card.id}
                name={cardName(card)}
                className="flex items-center gap-3 px-4 py-3 outline-offset-[-3px] hover:bg-accent/50 active:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-base leading-snug">
                    {cardName(card)}
                  </span>
                  <span className="block truncate text-muted-foreground text-sm leading-snug">
                    {capital(ukFuture(at, now))}
                    {card.nextStepNote && `. ${card.nextStepNote}`}
                  </span>
                </span>
                <ChevronRightIcon
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </SellerLink>
            </li>
          ))}
        </ul>
        {later > soon.length && (
          <Link
            href="/pipeline"
            className="flex min-h-12 items-center justify-center border-t font-medium text-base text-link outline-offset-[-3px] hover:bg-accent/60"
          >
            See all {later}
          </Link>
        )}
      </div>
    </section>
  );
}
