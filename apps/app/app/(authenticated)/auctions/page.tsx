import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { outwardCode, scanDistrictsFromAreas } from '@repo/scouting/src/track';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../components/header';
import { AuctionsTable } from './auctions-table';
import { type UnsoldRow, UnsoldTable } from './unsold-table';

export const metadata: Metadata = {
  title: 'Auctions — Kept',
  description:
    'Unsold lots still available, and upcoming UK auction lots, from free public sources',
};

const AuctionsPage = async () => {
  const { userId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  // Show lots auctioning today or in the future
  const now = new Date();
  const lots = await database.auctionLot.findMany({
    where: { auctionDate: { gte: now } },
    orderBy: [{ auctionDate: 'asc' }, { guidePriceMinPence: 'asc' }],
    take: 300,
  });

  // Unsold lots still on a house's own "available" list. Its own table, so
  // a deploy that lands before `pnpm migrate` shows a plain note here and
  // the rest of the page still loads (same pattern as /marketing/guides).
  let unsoldError: string | null = null;
  const unsold = await database.unsoldAuctionLot
    .findMany({
      where: { goneAt: null },
      orderBy: { firstSeenAt: 'desc' },
      take: 600,
    })
    .catch((err: unknown) => {
      const code = (err as { code?: string })?.code;
      unsoldError =
        code === 'P2021'
          ? 'The unsold-lots table does not exist in the live database yet. Run pnpm migrate, then reload.'
          : `Unsold lots could not be loaded: ${(err as Error)?.message ?? 'unknown error'}`;
      return [];
    });

  // The founder's scan areas (Settings → Scouting), to put their own lots
  // first. Best-effort: an unreadable setting only costs the filter.
  const areas = await database.setting
    .findUnique({ where: { key: 'scouting.areas' } })
    .catch(() => null);
  const districts = scanDistrictsFromAreas(areas?.value);

  const unsoldRows: UnsoldRow[] = unsold.map((l) => {
    const district = outwardCode(l.postcode);
    return {
      id: l.id,
      sourceHouse: l.sourceHouse,
      branch: l.branch,
      lotNumber: l.lotNumber,
      address: l.address,
      postcode: l.postcode,
      propertyType: l.propertyType,
      summary: l.summary,
      guidePriceMinPence: l.guidePriceMinPence,
      guidePriceMaxPence: l.guidePriceMaxPence,
      availablePricePence: l.availablePricePence,
      auctionDate: l.auctionDate ? l.auctionDate.toISOString() : null,
      lotUrl: l.lotUrl,
      firstSeenAt: l.firstSeenAt.toISOString(),
      status: l.status,
      inArea: district !== null && districts.has(district),
    };
  });

  return (
    <>
      <Header pages={[]} page="Auctions" />
      <div className="flex flex-1 flex-col gap-4 p-6">
        <section className="space-y-3">
          <div>
            <h2 className="font-semibold text-lg">Unsold lots, still available</h2>
            <p className="text-gray-600 text-sm dark:text-gray-400">
              These went to auction and did not sell. The auction house is
              inviting offers. Ring the auctioneer, not the owner.
            </p>
          </div>
          {unsoldError ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 text-sm">
              {unsoldError}
            </p>
          ) : (
            <UnsoldTable lots={unsoldRows} areaCount={districts.size} />
          )}
        </section>

        <h2 className="mt-4 font-semibold text-lg">Coming up at auction</h2>
        <AuctionsTable
          lots={lots.map((l) => {
            const va = (l.visualAssessment ?? null) as {
              condition?: string;
              flags?: string[];
              rationale?: string;
            } | null;
            return {
              id: l.id,
              sourceHouse: l.sourceHouse,
              sourceLotRef: l.sourceLotRef,
              auctionDate: l.auctionDate.toISOString(),
              address: l.address,
              postcode: l.postcode,
              propertyType: l.propertyType,
              guidePriceMinPence: l.guidePriceMinPence,
              guidePriceMaxPence: l.guidePriceMaxPence,
              lotUrl: l.lotUrl,
              condition: va?.condition ?? null,
              conditionFlags: Array.isArray(va?.flags) ? va.flags : [],
              conditionRationale: va?.rationale ?? null,
            };
          })}
        />
      </div>
    </>
  );
};

export default AuctionsPage;
