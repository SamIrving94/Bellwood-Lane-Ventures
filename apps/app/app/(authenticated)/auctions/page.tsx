import { soonCard, unsoldCard } from '@/lib/auction-cards';
import { buildUnsoldRows } from '@/lib/unsold-rows';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { log } from '@repo/observability/log';
import { scanDistrictsFromAreas } from '@repo/scouting/src/track';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { DidNotLoad } from '../components/did-not-load';
import { Page } from '../components/page-frame';
import { LotCardBones } from '../leads/components/card-bones';
import { Auctions } from './components/auctions';

export const metadata: Metadata = {
  title: 'Auctions — Kept',
  description: 'Homes that did not sell at auction, and the ones coming up.',
};

export const dynamic = 'force-dynamic';

/**
 * How far back a listing that has left its list still counts towards
 * "failed at 2 sales". Houses hold a sale every few weeks.
 */
const HISTORY_DAYS = 180;
const DAY_MS = 86_400_000;

/** Null when it could not be read, which is not the same as none. */
async function orNull<T>(what: string, read: Promise<T>): Promise<T | null> {
  try {
    return await read;
  } catch (error) {
    log.error(`[auctions] ${what} did not load`, { error: String(error) });
    return null;
  }
}

/**
 * Lots that have left a list are read too, for one reason: a home that failed
 * at two sales is listed twice, and the first listing may be gone by the time
 * the second is read. Only the ones still on a list are shown.
 */
async function readUnsold(now: Date) {
  const lots = await database.unsoldAuctionLot.findMany({
    where: {
      OR: [
        { goneAt: null },
        {
          lastSeenAt: { gte: new Date(now.getTime() - HISTORY_DAYS * DAY_MS) },
        },
      ],
    },
    orderBy: { firstSeenAt: 'desc' },
    take: 1500,
  });
  const details = await orNull(
    'lot details',
    database.unsoldLotDetail.findMany({
      where: { lotId: { in: lots.map((l) => l.id) } },
    })
  );
  return { lots, details };
}

async function Lots() {
  const now = new Date();
  const [unsold, soon, areas] = await Promise.all([
    orNull('unsold lots', readUnsold(now)),
    orNull(
      'lots coming up',
      database.auctionLot.findMany({
        where: { auctionDate: { gte: now } },
        orderBy: [{ auctionDate: 'asc' }, { guidePriceMinPence: 'asc' }],
        take: 300,
      })
    ),
    orNull(
      'scan areas',
      database.setting.findUnique({ where: { key: 'scouting.areas' } })
    ),
  ]);
  const districts = scanDistrictsFromAreas(areas?.value);
  const rows = unsold
    ? buildUnsoldRows({
        lots: unsold.lots,
        details: unsold.details ?? [],
        districts,
        now,
      })
    : [];
  return (
    <>
      {!(unsold && soon) && (
        <DidNotLoad>
          {unsold
            ? 'The lots coming up did not load.'
            : 'The unsold lots did not load.'}
        </DidNotLoad>
      )}
      {unsold && !unsold.details && (
        <DidNotLoad>
          We could not read the details, so the best ones are not first.
        </DidNotLoad>
      )}
      <Auctions
        hasAreas={districts.size > 0}
        lots={[
          ...rows.map((row) => unsoldCard(row, now)),
          ...(soon ?? []).map((lot) => soonCard(lot, now)),
        ]}
      />
      {rows.length > 0 && (
        <div className="mt-2 max-w-2xl space-y-2 text-muted-foreground text-sm">
          <p>
            The best ones are first: a seller under pressure, a freehold house,
            a price that has already failed, and homes nearby that sold for
            more. Local prices only sort this list. They are not a valuation,
            and nobody has viewed these homes.
          </p>
          <p>
            Contains HM Land Registry data © Crown copyright and database right,
            licensed under the Open Government Licence v3.0.
          </p>
        </div>
      )}
    </>
  );
}

const AuctionsPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  return (
    <Page
      title="Auctions"
      intro="Homes that went to auction and did not sell. The auction house is open to offers, so ring them, not the owner."
    >
      <Suspense fallback={<LotCardBones />}>
        <Lots />
      </Suspense>
    </Page>
  );
};

export default AuctionsPage;
