import { buildUnsoldRows } from '@/lib/unsold-rows';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { scanDistrictsFromAreas } from '@repo/scouting/src/track';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../components/header';
import { AuctionsTable } from './auctions-table';
import { UnsoldTable } from './unsold-table';

export const metadata: Metadata = {
  title: 'Auctions — Kept',
  description:
    'Unsold lots still available, and upcoming UK auction lots, from free public sources',
};

/**
 * How far back a listing that has left its list still counts towards
 * "failed at N sales". Houses hold a sale every few weeks.
 */
const UNSOLD_HISTORY_DAYS = 180;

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
  //
  // Lots that have LEFT a list are loaded too, for one reason: a home that
  // failed at two sales is listed twice, and the first listing may be gone
  // by the time the second is read. Only listings still on a list are shown.
  let unsoldError: string | null = null;
  const since = new Date(now.getTime() - UNSOLD_HISTORY_DAYS * 86_400_000);
  const unsoldAll = await database.unsoldAuctionLot
    .findMany({
      where: { OR: [{ goneAt: null }, { lastSeenAt: { gte: since } }] },
      orderBy: { firstSeenAt: 'desc' },
      take: 1500,
    })
    .catch((err: unknown) => {
      const code = (err as { code?: string })?.code;
      unsoldError =
        code === 'P2021'
          ? 'The unsold-lots table does not exist in the live database yet. Run pnpm migrate, then reload.'
          : `Unsold lots could not be loaded: ${(err as Error)?.message ?? 'unknown error'}`;
      return [];
    });

  // What each lot's page says and what sold nearby. A second table for the
  // same reason: without it the list still shows, unranked, with a note.
  let detailNote: string | null = null;
  const details = await database.unsoldLotDetail
    .findMany({ where: { lotId: { in: unsoldAll.map((l) => l.id) } } })
    .catch((err: unknown) => {
      const code = (err as { code?: string })?.code;
      detailNote =
        code === 'P2021'
          ? 'Lots are not ranked yet: the lot-detail table does not exist in the live database. Run pnpm migrate, then reload.'
          : 'Lots are not ranked: the lot details could not be loaded.';
      return [];
    });
  if (!detailNote && unsoldAll.length > 0 && details.length === 0) {
    detailNote =
      'Lots are not ranked yet. The job that reads each lot page runs every morning after the list is stored.';
  }

  // The founder's scan areas (Settings → Scouting), to put their own lots
  // first. Best-effort: an unreadable setting only costs the filter.
  const areas = await database.setting
    .findUnique({ where: { key: 'scouting.areas' } })
    .catch(() => null);
  const districts = scanDistrictsFromAreas(areas?.value);

  // The photo reads (Worth a call homes only, read each morning). Their own
  // table: missing before `pnpm migrate`, and then the rows simply show no
  // read. Nothing on the page depends on them.
  const photoReads = await database.photoConditionRead
    .findMany({
      where: {
        subject: 'unsold_lot',
        subjectId: { in: unsoldAll.map((l) => l.id) },
      },
    })
    .catch(() => []);

  const unsoldRows = buildUnsoldRows({
    lots: unsoldAll,
    details,
    districts,
    now,
    photoReads,
  });

  return (
    <>
      <Header pages={[]} page="Auctions" />
      <div className="flex flex-1 flex-col gap-4 p-6">
        <section className="space-y-3">
          <div>
            <h2 className="font-semibold text-lg">
              Unsold lots, still available
            </h2>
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
            <UnsoldTable
              lots={unsoldRows}
              areaCount={districts.size}
              detailNote={detailNote}
            />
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
