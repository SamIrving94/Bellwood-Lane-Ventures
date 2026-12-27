import { bookTotals, homeBack, isSold, putIn } from '@/lib/book';
import { pounds } from '@/lib/money';
import { signedInOnly } from '@/lib/signed-in';
import { ukOn } from '@/lib/uk-time';
import { calmAddress } from '@/lib/words';
import { database } from '@repo/database';
import { cn } from '@repo/design-system/lib/utils';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Nothing } from '../components/nothing';
import { Page, Panel, Section, Stat, Stats } from '../components/page-frame';
import { buttonStyle } from '../components/seller/button-style';

export const metadata: Metadata = {
  title: 'Homes we bought — Kept',
};

export const dynamic = 'force-dynamic';

const readHomes = () =>
  database.deal.findMany({
    where: { acquisitionPricePence: { not: null } },
    orderBy: [{ exitedAt: 'desc' }, { acquiredAt: 'desc' }],
    select: {
      id: true,
      address: true,
      postcode: true,
      acquisitionPricePence: true,
      acquiredAt: true,
      refurbCostPence: true,
      legalFeesPence: true,
      otherCostsPence: true,
      exitPricePence: true,
      exitedAt: true,
      realisedProfitPence: true,
    },
  });

type Home = Awaited<ReturnType<typeof readHomes>>[number];

const stillHeld = (homes: number): string => {
  if (homes === 0) {
    return 'Every one is sold';
  }
  return `${homes} home${homes === 1 ? '' : 's'} not sold yet`;
};

const percent = (n: number) =>
  `${n < 0 ? '−' : ''}${Math.abs(Math.round(n * 10) / 10)}%`;

function HomeRow({ h, now }: { h: Home; now: Date }) {
  const back = homeBack(h);
  const profit = isSold(h) ? h.realisedProfitPence : null;
  return (
    <Link
      href={`/deals/${h.id}#money`}
      className="flex items-center gap-4 border-t px-5 py-3.5 outline-offset-[-3px] first:border-t-0 hover:bg-accent/50 active:bg-accent"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-base leading-snug [overflow-wrap:anywhere]">
          {calmAddress(h.address)}
        </span>
        <span className="block text-muted-foreground text-sm">
          {[
            h.postcode,
            h.acquiredAt && `Bought ${ukOn(h.acquiredAt, now)}`,
            isSold(h) && h.exitedAt && `Sold ${ukOn(h.exitedAt, now)}`,
          ]
            .filter(Boolean)
            .join('. ')}
        </span>
        <span className="block text-muted-foreground text-sm tabular-nums">
          {pounds(putIn(h))} put in
          {isSold(h) && `, sold for ${pounds(h.exitPricePence ?? 0)}`}
        </span>
      </span>
      {profit !== null && (
        <span className="shrink-0 text-right tabular-nums">
          <span
            className={cn(
              'block font-semibold text-base',
              profit >= 0 ? 'text-good-ink' : 'text-bad-ink'
            )}
          >
            {profit >= 0
              ? `${pounds(profit)} profit`
              : `${pounds(-profit)} loss`}
          </span>
          {back !== null && (
            <span className="block text-muted-foreground text-sm">
              {percent(back)} return
            </span>
          )}
        </span>
      )}
    </Link>
  );
}

/** Every home we have put our own money into, and what came of it. */
const BookPage = async () => {
  await signedInOnly();
  const now = new Date();
  const homes = await readHomes();
  const totals = bookTotals(homes);
  const lists = [
    { title: 'Still ours', homes: homes.filter((h) => !isSold(h)) },
    { title: 'Sold', homes: homes.filter(isSold) },
  ].filter((l) => l.homes.length > 0);

  return (
    <Page
      title="Homes we bought"
      intro="What we put into each one, and what we made when it sold."
      className="gap-8"
    >
      {homes.length === 0 ? (
        <Nothing
          title="No homes bought yet."
          hint="When we buy one, open the seller’s Details page and put in what we paid, under Money. It shows here."
        >
          <Link href="/pipeline" className={`${buttonStyle(true)} px-5`}>
            Open the Pipeline
          </Link>
        </Nothing>
      ) : (
        <>
          <Stats>
            <Stat
              label="Profit so far"
              value={
                <span className={cn(totals.profit < 0 && 'text-bad-ink')}>
                  {pounds(totals.profit)}
                </span>
              }
              hint="After every cost"
            />
            <Stat
              label="Return"
              value={totals.back === null ? 'None yet' : percent(totals.back)}
              hint="On the money put in"
            />
            <Stat
              label="Sold at a profit"
              value={totals.sold === 0 ? 'None yet' : totals.wins}
              hint={
                totals.sold === 0
                  ? 'Nothing sold so far'
                  : `Out of ${totals.sold} sold`
              }
            />
            <Stat
              label="In homes now"
              value={pounds(totals.tiedUp)}
              hint={stillHeld(totals.held)}
            />
          </Stats>
          {lists.map((list) => (
            <Section key={list.title} title={list.title}>
              <Panel flush>
                {list.homes.map((h) => (
                  <HomeRow key={h.id} h={h} now={now} />
                ))}
              </Panel>
            </Section>
          ))}
        </>
      )}
    </Page>
  );
};

export default BookPage;
