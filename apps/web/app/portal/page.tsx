import { getCurrentAgent } from '@/app/partners/_lib/auth';
import { AGENT_SIDE_PUBLIC } from '@/lib/public-sections';
import { brand } from '@repo/brand';
import { database } from '@repo/database';
import { greetingName } from '@repo/database/person-name';
import { SIGNED_OFFER_NOTIFIER } from '@repo/deal-updates';
import Link from 'next/link';
import { CopyButton } from './copy-button';

export const dynamic = 'force-dynamic';

function formatGBP(pence: number | null | undefined) {
  if (pence == null) return '—';
  return `£${Math.round(pence / 100).toLocaleString('en-GB')}`;
}

// Status pills stay inside the Kept palette (DESIGN.md bans the
// emerald/blue/amber stock scale): warm neutrals for passive states, leaf
// for live/positive, wax reserved for the one state that needs attention.
const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-stone-100 text-stone-600',
  processing: 'bg-soft text-body',
  quoted: 'bg-leaf/10 text-leaf-dark',
  accepted: 'bg-leaf/15 text-leaf-dark',
  declined: 'bg-wax/10 text-wax',
  expired: 'bg-stone-100 text-stone-500',
  converted_to_deal: 'bg-forest text-cream',
};

export default async function PortalPage() {
  const agent = await getCurrentAgent();
  if (!agent) return null;

  const quotes = await database.quoteRequest.findMany({
    where: { referralCode: agent.referralCode },
    include: { offer: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  // Figures only for offers a person has approved and sent (founder, 20 Dec
  // 2026). Before that the stored numbers are the engine's internal
  // estimate and the agent sees a dash. Same test as /track.
  const sentUpdates =
    quotes.length === 0
      ? []
      : await database.dealUpdate
          .findMany({
            where: {
              quoteRequestId: { in: quotes.map((q) => q.id) },
              kind: 'offer_sent',
              notifiedBy: SIGNED_OFFER_NOTIFIER,
            },
            orderBy: { createdAt: 'asc' },
            select: { quoteRequestId: true, metadata: true },
          })
          .catch(() => []);
  // Latest sent figure per request (the person-sent figure can differ
  // from the first estimate).
  const sentOfferPence = new Map<string, number | null>();
  for (const u of sentUpdates) {
    if (!u.quoteRequestId) continue;
    const meta = (u.metadata ?? {}) as Record<string, unknown>;
    sentOfferPence.set(
      u.quoteRequestId,
      typeof meta.offerPence === 'number' ? meta.offerPence : null
    );
  }

  const metrics = {
    total: quotes.length,
    quoted: quotes.filter((q) => q.status === 'quoted').length,
    accepted: quotes.filter((q) => q.status === 'accepted').length,
    completed: quotes.filter((q) => q.status === 'converted_to_deal').length,
  };

  // Fall back to the brand's canonical URL, never localhost — an unset env
  // var must not hand agents an unshareable link.
  const referralLink = `${process.env.NEXT_PUBLIC_WEB_URL || brand.url}/partners/${agent.referralCode}`;

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      {/* Greeting */}
      <section>
        <p className="font-serif text-[13px] text-leaf">Welcome back</p>
        <h1 className="mt-1 font-semibold font-serif text-4xl">
          Hello, {greetingName(agent.contactName) ?? 'welcome back'}.
        </h1>
      </section>

      {/* Referral link */}
      <section className="mt-10 rounded-[2px] border-2 border-leaf/40 bg-soft p-8">
        <p className="font-serif text-[13px] text-leaf">Your referral link</p>
        <p className="mt-2 font-serif text-xl">
          Share this with a seller. We credit every offer back to you.
        </p>
        <div className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row">
          <input
            readOnly
            value={referralLink}
            className="flex-1 rounded-xl border border-stone-300 bg-white px-4 py-3 font-mono text-sm"
          />
          <CopyButton text={referralLink} />
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm text-stone-600">
          <span className="font-serif text-[13px] text-stone-500">
            Referral code:
          </span>
          <span className="font-mono font-semibold text-forest">
            {agent.referralCode}
          </span>
        </div>
      </section>

      {/* Metrics — a single ledger strip with hairline dividers, not the
          four-card template grid */}
      <section className="mt-10 rounded-[2px] border border-stone-200 bg-white">
        <div className="grid grid-cols-2 divide-x divide-stone-200 md:grid-cols-4">
          {[
            { label: 'Total referrals', value: metrics.total },
            { label: 'Live quotes', value: metrics.quoted },
            { label: 'Accepted', value: metrics.accepted },
            { label: 'Completed', value: metrics.completed },
          ].map((m) => (
            <div key={m.label} className="p-6">
              <p className="font-serif text-[13px] text-stone-500">{m.label}</p>
              <p className="mt-2 font-semibold font-serif text-4xl">
                {m.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent quotes */}
      <section className="mt-10">
        <h2 className="font-semibold font-serif text-2xl">Recent referrals</h2>
        {quotes.length === 0 ? (
          <div className="mt-6 rounded-[2px] border border-stone-300 border-dashed bg-white p-10 text-center">
            <p className="font-serif text-lg">No referrals yet.</p>
            <p className="mt-2 text-sm text-stone-600">
              Share your referral link with a seller. Anything they submit using
              it will show up here.
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-[2px] border border-stone-200 bg-white">
            <table className="min-w-full divide-y divide-stone-200 text-sm">
              <thead className="bg-stone-50 font-serif text-[13px] text-stone-500">
                <tr>
                  <th className="px-5 py-3 text-left">Property</th>
                  <th className="px-5 py-3 text-left">Status</th>
                  <th className="px-5 py-3 text-right">AVM mid</th>
                  <th className="px-5 py-3 text-right">Our offer</th>
                  <th className="px-5 py-3 text-right">
                    Est. earnings
                    <span className="block font-normal normal-case tracking-normal">
                      illustrative at 1%, your written terms apply
                    </span>
                  </th>
                  <th className="px-5 py-3 text-left">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {quotes.map((q) => {
                  const sent = q.offer !== null && sentOfferPence.has(q.id);
                  const offerPence = sent
                    ? (sentOfferPence.get(q.id) ?? q.offer?.offerPence ?? null)
                    : null;
                  const avmMid =
                    sent && q.offer
                      ? Math.round(
                          (q.offer.estimatedMarketValueMinPence +
                            q.offer.estimatedMarketValueMaxPence) /
                            2
                        )
                      : null;
                  const estEarnings =
                    offerPence !== null ? Math.round(offerPence * 0.01) : null; // estimated sale commission at 1%, resale instruction not counted yet
                  return (
                    <tr key={q.id} className="hover:bg-stone-50">
                      <td className="px-5 py-3">
                        <p className="font-medium">{q.address}</p>
                        <p className="text-stone-500 text-xs">{q.postcode}</p>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-medium text-xs ${STATUS_STYLES[q.status] || 'bg-stone-100 text-stone-600'}`}
                        >
                          {q.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right text-stone-600">
                        {formatGBP(avmMid)}
                      </td>
                      <td className="px-5 py-3 text-right font-medium">
                        {formatGBP(offerPence)}
                      </td>
                      <td className="px-5 py-3 text-right font-medium text-leaf">
                        {formatGBP(estEarnings)}
                      </td>
                      <td className="px-5 py-3 text-stone-500 text-xs">
                        {q.createdAt.toLocaleDateString('en-GB')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Tier upsell */}
      {agent.tier === 'partner' && (
        <section className="mt-10 rounded-[2px] bg-forest p-8 text-white">
          <p className="font-serif text-[13px] text-leaf">Unlock Preferred</p>
          <p className="mt-2 font-semibold font-serif text-2xl">
            Complete 3 referrals to move up.
          </p>
          <p className="mt-3 text-sm text-white/70">
            Preferred tier unlocks priority offer handling, a co-branded landing
            page, and featured placement on our partner wall.
          </p>
        </section>
      )}

      {/* Tools — the two things an agent actually uses day-to-day. Both pages
          404 while the agent side is hidden (lib/public-sections.ts). */}
      {AGENT_SIDE_PUBLIC && (
        <section className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link
            href="/save-the-sale"
            className="rounded-[2px] border-2 border-leaf/40 bg-white p-6 transition hover:border-leaf"
          >
            <p className="font-semibold font-serif text-lg">Save a sale →</p>
            <p className="mt-2 text-sm text-stone-600">
              Sale collapsed? Send the address — an indicative figure on screen,
              credited to your referral code.
            </p>
          </Link>
          <Link
            href="/agents/score"
            className="rounded-[2px] border-2 border-leaf/40 bg-white p-6 transition hover:border-leaf"
          >
            <p className="font-semibold font-serif text-lg">Kept Score →</p>
            <p className="mt-2 text-sm text-stone-600">
              An indicative range to show a seller before you leave their living
              room.
            </p>
          </Link>
        </section>
      )}

      {/* Resources */}
      <section className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {AGENT_SIDE_PUBLIC && (
          <Link
            href="/instant-offer/partner-brief"
            className="rounded-[2px] border border-stone-200 bg-white p-6 transition hover:border-leaf"
          >
            <p className="font-semibold font-serif text-lg">
              Agent Partner Brief →
            </p>
            <p className="mt-2 text-sm text-stone-600">
              Printable one-pager to show clients and colleagues.
            </p>
          </Link>
        )}
        <Link
          href="/instant-offer/seller-disclosure"
          className="rounded-[2px] border border-stone-200 bg-white p-6 transition hover:border-leaf"
        >
          <p className="font-semibold font-serif text-lg">
            Seller Disclosure Form →
          </p>
          <p className="mt-2 text-sm text-stone-600">
            DMCC 2024 + NTS-compliant. Print and have your seller sign.
          </p>
        </Link>
      </section>
    </main>
  );
}
