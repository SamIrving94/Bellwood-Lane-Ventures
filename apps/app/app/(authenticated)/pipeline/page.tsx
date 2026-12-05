import { cardSourceLabel, stageLabel } from '@/lib/pipeline-stages';
import { leadChannelLabel } from '@repo/analytics/lead-source';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '../components/header';
import { AddDealDialog } from './components/add-deal-dialog';
import { DoNow } from './components/do-now';
import { type BoardCard, PipelineBoard } from './components/pipeline-board';

export const metadata: Metadata = {
  title: 'Pipeline — Kept',
  description: 'Every seller, from first enquiry to completion.',
};

export const dynamic = 'force-dynamic';

// One pipeline (Dec 2026): every enquiry lands here. Scouted prospects
// live on /leads (Scout) until someone moves them in.
type Tab = 'deals' | 'archive';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'deals', label: 'Pipeline' },
  { id: 'archive', label: 'Lost & done' },
];

function formatGBP(pence?: number | null): string {
  if (pence == null) return '—';
  return `£${Math.round(pence / 100).toLocaleString('en-GB')}`;
}

const PipelinePage = async ({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) => {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const { tab: rawTab } = await searchParams;
  // Old links to the Leads tab go to Scout, where scouted leads live now.
  if (rawTab === 'leads') redirect('/leads');
  const tab: Tab = (
    TABS.some((t) => t.id === rawTab) ? rawTab : 'deals'
  ) as Tab;

  const [activeDealCount, archivedDealCount] = await Promise.all([
    database.deal.count({
      where: { status: { notIn: ['completed', 'rejected', 'withdrawn'] } },
    }),
    database.deal.count({
      where: { status: { in: ['completed', 'rejected', 'withdrawn'] } },
    }),
  ]);

  return (
    <>
      <Header pages={[]} page="Pipeline">
        {tab === 'deals' && (
          <div className="pr-4">
            <AddDealDialog />
          </div>
        )}
      </Header>

      <div className="flex flex-1 flex-col gap-4 p-6">
        {/* Tabs */}
        <nav className="flex items-center gap-1 border-b">
          {TABS.map((t) => {
            const isActive = t.id === tab;
            const count =
              t.id === 'deals' ? activeDealCount : archivedDealCount;
            return (
              <Link
                key={t.id}
                href={`/pipeline?tab=${t.id}`}
                className={`relative inline-flex items-center gap-2 px-4 py-2.5 text-sm transition ${
                  isActive
                    ? 'font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    isActive
                      ? 'bg-foreground text-background'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {count}
                </span>
                {isActive && (
                  <span className="absolute right-0 bottom-[-1px] left-0 h-[2px] bg-foreground" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Tab content */}
        {tab === 'deals' && <DealsTabContent />}
        {tab === 'archive' && <ArchiveTabContent />}
      </div>
    </>
  );
};

async function DealsTabContent() {
  const deals = await database.deal.findMany({
    where: { status: { notIn: ['completed', 'rejected', 'withdrawn'] } },
    orderBy: { stageEnteredAt: 'asc' },
  });
  // Next steps live in their own table (DealPlan). Read apart, and an empty
  // map if it is not migrated yet, so the board never breaks on it.
  const plans = await database.dealPlan
    .findMany({
      where: { dealId: { in: deals.map((d) => d.id) } },
      select: { dealId: true, nextStepAt: true, nextStepNote: true },
    })
    .catch(() => []);
  const byDeal = new Map(plans.map((p) => [p.dealId, p]));
  // Where each card came from: the first enquiry joined to it (which form,
  // and for the website what brought them). Same tolerance as above.
  const links = await database.quoteDealLink
    .findMany({
      where: { dealId: { in: deals.map((d) => d.id) } },
      orderBy: { createdAt: 'asc' },
      select: {
        dealId: true,
        quoteRequest: {
          select: { source: true, visitSource: { select: { channel: true } } },
        },
      },
    })
    .catch(() => []);
  const firstEnquiry = new Map<string, (typeof links)[number]>();
  for (const l of links) {
    if (!firstEnquiry.has(l.dealId)) {
      firstEnquiry.set(l.dealId, l);
    }
  }
  const cards: BoardCard[] = deals.map((d) => {
    const q = firstEnquiry.get(d.id)?.quoteRequest;
    return {
      ...d,
      nextStepAt: byDeal.get(d.id)?.nextStepAt ?? null,
      nextStepNote: byDeal.get(d.id)?.nextStepNote ?? null,
      sourceLabel: cardSourceLabel({
        dealSource: d.source,
        formSource: q?.source,
        channelLabel: leadChannelLabel(q?.visitSource?.channel),
      }),
    };
  });
  return (
    <>
      <DoNow cards={cards} />
      <PipelineBoard initialDeals={cards} />
    </>
  );
}

async function ArchiveTabContent() {
  const archived = await database.deal.findMany({
    where: { status: { in: ['completed', 'rejected', 'withdrawn'] } },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });
  if (archived.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 border-dashed bg-slate-50/50 p-12 text-center">
        <p className="font-serif text-2xl text-slate-700">
          Nothing archived yet.
        </p>
        <p className="mt-2 text-muted-foreground text-sm">
          Completed, rejected and withdrawn deals appear here for retros.
        </p>
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <table className="min-w-full divide-y text-sm">
        <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-widest">
          <tr>
            <th className="px-5 py-3 text-left">Property</th>
            <th className="px-5 py-3 text-left">Outcome</th>
            <th className="px-5 py-3 text-right">Offer</th>
            <th className="px-5 py-3 text-right">Closed</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {archived.map((d) => {
            const tone =
              d.status === 'completed'
                ? 'text-emerald-700'
                : d.status === 'rejected'
                  ? 'text-rose-700'
                  : 'text-slate-500';
            return (
              <tr key={d.id} className="hover:bg-muted/30">
                <td className="px-5 py-3">
                  <Link
                    href={`/deals/${d.id}`}
                    className="font-medium hover:underline"
                  >
                    {d.address}
                  </Link>
                  <p className="text-muted-foreground text-xs">
                    {d.postcode}
                    {d.bedrooms ? ` · ${d.bedrooms} bed` : ''}
                  </p>
                </td>
                <td className={`px-5 py-3 text-xs uppercase ${tone}`}>
                  {stageLabel(d.status)}
                </td>
                <td className="px-5 py-3 text-right">
                  {formatGBP(d.ourOfferPence ?? d.askingPricePence)}
                </td>
                <td className="px-5 py-3 text-right text-muted-foreground text-xs">
                  {d.updatedAt.toLocaleDateString('en-GB')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default PipelinePage;
