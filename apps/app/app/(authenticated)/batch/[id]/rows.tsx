import {
  type ListedHome,
  gapWords,
  homeWords,
  moreFacts,
  priceMoved,
  worthWords,
} from '@/lib/batch/words';
import { aboutPounds, pounds } from '@/lib/money';
import { calmAddress } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import { ChevronDownIcon } from 'lucide-react';
import Link from 'next/link';
import { Facts } from '../../components/facts';
import { Panel } from '../../components/page-frame';
import { QUIET_BUTTON } from '../../components/seller/button-style';
import { ShowMore } from '../../components/show-more';
import { Pill } from '../../components/tone';

export type Valued = ListedHome & {
  id: string;
  address: string;
  postcode: string | null;
  bedrooms: number | null;
  mappedType: string | null;
  propertyType: string;
  condition: string | null;
  changeStatus: string | null;
  signOffPricePence: number | null;
  estimatedMarketValuePence: number;
  discountPercent: number;
};

const FIRST = 20;
const COLUMNS =
  '@3xl:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_6rem] @3xl:gap-x-4';

export const whereIs = (home: { address: string; postcode: string | null }) =>
  // The two halves of a postcode stay on one line.
  [calmAddress(home.address), home.postcode?.replace(' ', '\u00a0')]
    .filter(Boolean)
    .join(', ');

const priceOf = (home: Valued) =>
  home.benchmarkUsed === 'sign_off'
    ? home.signOffPricePence
    : home.acceptableTradeOfferPence;

const GAP: Record<string, string> = {
  good: 'text-good-ink',
  bad: 'text-bad-ink',
};

/** The biggest discount first. Each one opens to show the rest. */
export function ValuedHomes({
  homes,
  hasLast,
}: {
  homes: Valued[];
  /** There was a list before this one, so "New" means something. */
  hasLast: boolean;
}) {
  return (
    <Panel flush className="@container">
      <div
        aria-hidden
        className="@3xl:flex hidden items-center gap-4 border-b bg-muted/40 px-5 py-2.5 text-muted-foreground text-sm"
      >
        <div className={cn('grid flex-1', COLUMNS)}>
          <span>Home</span>
          <span className="text-right">Worth about</span>
          <span className="text-right">Their price</span>
          <span className="text-right">Discount</span>
        </div>
        <span className="size-5" />
      </div>
      <ShowMore first={FIRST} what="homes" more="mx-5 mb-5 w-auto">
        {homes.map((home) => (
          <li key={home.id} className="border-t first:border-t-0">
            <Home home={home} hasLast={hasLast} />
          </li>
        ))}
      </ShowMore>
    </Panel>
  );
}

function Home({ home, hasLast }: { home: Valued; hasLast: boolean }) {
  const gap = gapWords(home.discountPercent);
  const price = priceOf(home);
  const facts = moreFacts(home);
  return (
    <details data-fold className="group/fold">
      <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-3.5 outline-offset-[-3px] hover:bg-accent/50 active:bg-accent [&::-webkit-details-marker]:hidden">
        <span
          className={cn(
            'grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1',
            COLUMNS
          )}
        >
          <span className="min-w-0 self-start [overflow-wrap:anywhere]">
            <span className="block font-semibold leading-snug">
              {whereIs(home)}
            </span>
            <span className="@3xl:block hidden text-muted-foreground text-sm">
              {homeWords(home)}
            </span>
            <Marks home={home} hasLast={hasLast} className="@3xl:flex hidden" />
          </span>
          <span className="@3xl:block hidden text-right tabular-nums">
            <span className="sr-only">Worth about </span>
            {aboutPounds(home.estimatedMarketValuePence)}
          </span>
          <span className="@3xl:block hidden text-right tabular-nums">
            <span className="sr-only">Their price </span>
            {price ? pounds(price) : null}
          </span>
          <span
            className={cn(
              '@3xl:self-auto self-start whitespace-nowrap text-right font-semibold tabular-nums',
              GAP[gap.tone]
            )}
          >
            {gap.words}
          </span>
          <span className="col-span-2 @3xl:hidden text-muted-foreground text-sm">
            {homeWords(home)}
          </span>
          <span className="col-span-2 @3xl:hidden text-sm">
            {worthWords(home.estimatedMarketValuePence, price)}
          </span>
          <Marks
            home={home}
            hasLast={hasLast}
            className="col-span-2 @3xl:hidden"
          />
        </span>
        <ChevronDownIcon
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open/fold:rotate-180"
        />
      </summary>
      <div className="flex max-w-2xl flex-col gap-3 px-5 pt-1 pb-5">
        {facts.length > 0 && <Facts facts={facts} />}
        {home.postcode && (
          <Link
            href={`/research?q=${encodeURIComponent(
              `What have homes like a ${homeWords({ ...home, condition: null })} sold for near ${home.postcode}?`
            )}`}
            className={`${QUIET_BUTTON} -mx-2 self-start`}
          >
            Ask about sold prices near {home.postcode}
          </Link>
        )}
      </div>
    </details>
  );
}

function Marks({
  home,
  hasLast,
  className,
}: { home: Valued; hasLast: boolean; className: string }) {
  const isNew = hasLast && home.changeStatus === 'new';
  const moved = priceMoved(home);
  return isNew || moved ? (
    <span className={cn('mt-1 flex flex-wrap gap-1.5', className)}>
      {isNew && <Pill tone="info">New</Pill>}
      {moved && <Pill tone="warn">Price changed</Pill>}
    </span>
  ) : null;
}
