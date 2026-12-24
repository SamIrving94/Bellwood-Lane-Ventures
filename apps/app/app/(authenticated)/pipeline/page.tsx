import { needFlag, needsYouLine } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import {
  loadCardSummaries,
  loadNotNow,
  notNowIds,
} from '@/lib/pipeline-queries';
import {
  cardFlag,
  cardSourceLabel,
  chaseTries,
  stageLabel,
} from '@/lib/pipeline-stages';
import { loadPeople } from '@/lib/seller-cards';
import { leadChannelLabel } from '@repo/analytics/lead-source';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { firstName } from '@repo/push/message';
import { ChevronRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '../components/header';
import { AddDealDialog } from './components/add-deal-dialog';
import { BringBackButton } from './components/bring-back-button';
import { PipelineNumbers } from './components/numbers';
import { type BoardCard, PipelineBoard } from './components/pipeline-board';

export const metadata: Metadata = {
  title: 'Pipeline — Kept',
  description: 'Every seller, from first enquiry to completion.',
};

export const dynamic = 'force-dynamic';

// One pipeline (Dec 2026): every enquiry lands here. Scouted prospects
// live on /leads (Scout) until someone moves them in.
type Tab = 'deals' | 'notnow' | 'archive' | 'numbers';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'deals', label: 'Pipeline' },
  { id: 'notnow', label: 'Not now' },
  { id: 'archive', label: 'Lost & done' },
  { id: 'numbers', label: 'Numbers' },
];

function formatGBP(pence?: number | null): string {
  if (pence == null) return '—';
  return `£${Math.round(pence / 100).toLocaleString('en-GB')}`;
}

const PipelinePage = async ({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) => {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const { tab: rawTab, q: rawQ } = await searchParams;
  const q = (rawQ ?? '').trim().slice(0, 80);
  // Old links to the Leads tab go to Scout, where scouted leads live now.
  if (rawTab === 'leads') redirect('/leads');
  const tab: Tab = (
    TABS.some((t) => t.id === rawTab) ? rawTab : 'deals'
  ) as Tab;

  const parked = await notNowIds();
  const [activeDealCount, archivedDealCount] = await Promise.all([
    database.deal.count({
      where: { status: { notIn: ['completed', 'rejected', 'withdrawn'] } },
    }),
    database.deal.count({
      where: {
        status: { in: ['completed', 'rejected', 'withdrawn'] },
        id: { notIn: parked },
      },
    }),
  ]);
  const counts: Record<Tab, number | null> = {
    deals: activeDealCount,
    notnow: parked.length,
    archive: archivedDealCount,
    numbers: null,
  };

  return (
    <>
      <Header pages={[]} page="Pipeline">
        {tab === 'deals' && (
          <div className="pr-4">
            <AddDealDialog />
          </div>
        )}
      </Header>

      <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
        {/* Tabs */}
        <nav className="-mx-4 flex items-center gap-1 overflow-x-auto border-b px-4 [scrollbar-width:none] md:mx-0 md:px-0">
          {TABS.map((t) => {
            const isActive = t.id === tab;
            const count = counts[t.id];
            return (
              <Link
                key={t.id}
                href={`/pipeline?tab=${t.id}`}
                className={`relative inline-flex shrink-0 items-center gap-2 px-4 py-2.5 text-sm transition ${
                  isActive
                    ? 'font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
                {count !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      isActive
                        ? 'bg-foreground text-background'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {count}
                  </span>
                )}
                {isActive && (
                  <span className="absolute right-0 bottom-[-1px] left-0 h-[2px] bg-foreground" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Search: postcode first, then name, address, phone or email. */}
        <form action="/pipeline" className="flex max-w-md gap-2">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Find a seller: postcode, name or phone"
            className="h-10 flex-1 rounded-md border bg-background px-3 text-sm"
            aria-label="Find a seller"
          />
          <button
            type="submit"
            className="h-10 rounded-md bg-foreground px-4 font-medium text-background text-sm"
          >
            Find
          </button>
        </form>

        {/* Tab content */}
        {q ? (
          <SearchResults q={q} parked={parked} />
        ) : (
          <>
            {tab === 'deals' && <DealsTabContent />}
            {tab === 'notnow' && <NotNowTabContent />}
            {tab === 'archive' && <ArchiveTabContent parked={parked} />}
            {tab === 'numbers' && <PipelineNumbers />}
          </>
        )}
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
  const newCards = deals.filter((d) => d.status === 'new_lead');
  const needs = await loadNeedsYou();
  const needOf = new Map(needs.items.map((n) => [n.card.id, n]));
  const planned = deals.map((d) => ({
    ...d,
    parked: false,
    nextStepAt: byDeal.get(d.id)?.nextStepAt ?? null,
    nextStepNote: byDeal.get(d.id)?.nextStepNote ?? null,
  }));
  const [summaries, { people }, contacts] = await Promise.all([
    loadCardSummaries(deals.map((d) => d.id)),
    loadPeople(planned, (id) => needOf.get(id)?.kind === 'wrote'),
    // Chase steps: the tries on each New card.
    database.dealActivity
      .findMany({
        where: {
          dealId: { in: newCards.map((d) => d.id) },
          action: 'contact',
        },
        select: { dealId: true, action: true, detail: true, createdAt: true },
      })
      .catch(() => []),
  ]);
  const flagOf = (d: (typeof planned)[number]) => {
    const need = needOf.get(d.id);
    if (need) {
      return needFlag(need);
    }
    // The list did not load in full: fall back to the dates on the card.
    return needs.complete ? null : cardFlag(d);
  };
  const cards: BoardCard[] = planned.flatMap((d) => {
    const person = people.get(d.id);
    if (!person) {
      return [];
    }
    const q = firstEnquiry.get(d.id)?.quoteRequest;
    return [
      {
        ...d,
        person,
        flag: flagOf(d),
        summary: summaries.get(d.id) ?? null,
        tries:
          d.status === 'new_lead'
            ? chaseTries(
                contacts.filter((a) => a.dealId === d.id),
                d.stageEnteredAt
              )
            : 0,
        sourceLabel: cardSourceLabel({
          dealSource: d.source,
          formSource: q?.source,
          channelLabel: leadChannelLabel(q?.visitSource?.channel),
        }),
      },
    ];
  });
  return (
    <>
      {needs.count > 0 && (
        <Link
          href="/"
          className="flex min-h-12 items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-base transition hover:bg-accent"
        >
          <span className="flex-1">
            <span className="font-semibold">{needsYouLine(needs.count)}.</span>{' '}
            Open your list
          </span>
          <ChevronRightIcon
            aria-hidden
            className="h-5 w-5 shrink-0 text-muted-foreground"
          />
        </Link>
      )}
      <PipelineBoard initialDeals={cards} />
    </>
  );
}

/** Parked sellers, soonest check-in first, each with a way back. */
async function NotNowTabContent() {
  const cards = await loadNotNow();
  if (cards.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed p-12 text-center">
        <p className="font-serif text-2xl">Nobody parked.</p>
        <p className="mt-2 text-muted-foreground text-sm">
          Seller not ready yet? On their card tap Done, then "Not now". They
          come back on Home on the date you pick.
        </p>
      </div>
    );
  }
  const now = Date.now();
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <table className="min-w-full divide-y text-sm">
        <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-widest">
          <tr>
            <th className="px-5 py-3 text-left">Seller</th>
            <th className="px-5 py-3 text-left">Check in</th>
            <th className="px-5 py-3 text-right" />
          </tr>
        </thead>
        <tbody className="divide-y">
          {cards.map((c) => {
            const due = c.nextStepAt && c.nextStepAt.getTime() <= now;
            return (
              <tr key={c.id} className="hover:bg-muted/30">
                <td className="px-5 py-3">
                  <Link
                    href={`/deals/${c.id}`}
                    className="font-medium hover:underline"
                  >
                    {c.sellerName || c.address}
                  </Link>
                  <p className="text-muted-foreground text-xs">{c.postcode}</p>
                </td>
                <td className="px-5 py-3">
                  {c.nextStepAt
                    ? c.nextStepAt.toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'No date'}
                  {due && (
                    <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900 text-xs">
                      Due now
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-right">
                  <BringBackButton
                    seller={{
                      dealId: c.id,
                      first: firstName(c.sellerName),
                      phone: null,
                      keep: null,
                      waiting: false,
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Everyone who matches, open or closed, so an old seller is found too. */
async function SearchResults({ q, parked }: { q: string; parked: string[] }) {
  const digits = q.replace(/\D/g, '');
  const compact = q.replace(/\s+/g, '');
  const found = await database.deal.findMany({
    where: {
      OR: [
        { postcode: { contains: q, mode: 'insensitive' } },
        { postcode: { contains: compact, mode: 'insensitive' } },
        { sellerName: { contains: q, mode: 'insensitive' } },
        { address: { contains: q, mode: 'insensitive' } },
        { sellerEmail: { contains: q, mode: 'insensitive' } },
        ...(digits.length >= 6
          ? [{ sellerPhone: { contains: digits.slice(-9) } }]
          : []),
      ],
    },
    orderBy: { updatedAt: 'desc' },
    take: 50,
    select: {
      id: true,
      status: true,
      sellerName: true,
      address: true,
      postcode: true,
      updatedAt: true,
    },
  });
  const parkedSet = new Set(parked);
  return (
    <section>
      <p className="mb-2 text-muted-foreground text-sm">
        {found.length === 0
          ? `Nobody found for "${q}".`
          : `${found.length}${found.length === 50 ? '+' : ''} found for "${q}".`}{' '}
        <Link href="/pipeline" className="underline">
          Clear
        </Link>
      </p>
      {found.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {found.map((d) => (
            <li key={d.id}>
              <Link
                href={`/deals/${d.id}`}
                className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-muted/30"
              >
                <span>
                  <span className="font-medium">
                    {d.sellerName || d.address}
                  </span>
                  <span className="block text-muted-foreground text-xs">
                    {d.sellerName ? `${d.address}, ` : ''}
                    {d.postcode}
                  </span>
                </span>
                <span className="rounded bg-muted px-2 py-0.5 text-xs">
                  {parkedSet.has(d.id) ? 'Not now' : stageLabel(d.status)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function ArchiveTabContent({ parked }: { parked: string[] }) {
  const archived = await database.deal.findMany({
    where: {
      status: { in: ['completed', 'rejected', 'withdrawn'] },
      id: { notIn: parked },
    },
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
