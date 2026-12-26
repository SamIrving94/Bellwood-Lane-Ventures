import { database } from '@repo/database';
import type { Metadata } from 'next';
import { Header } from '../components/header';

export const metadata: Metadata = {
  title: 'Partners — Kept',
};

export const dynamic = 'force-dynamic';

const TIER_TONE: Record<string, string> = {
  partner: 'bg-muted/70 text-muted-foreground',
  preferred: 'bg-warn-tint text-warn-ink',
  elite: 'bg-warn-soft ring-1 ring-warn-line text-warn-ink',
};

export default async function PartnersPage() {
  const [agents, totalReferrals, totalDeals] = await Promise.all([
    database.agentAccount.findMany({
      orderBy: [{ totalReferrals: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    }),
    database.agentAccount.aggregate({ _sum: { totalReferrals: true } }),
    database.agentAccount.aggregate({ _sum: { totalDeals: true } }),
  ]);

  return (
    <>
      <Header
        pages={[{ title: 'Partners', url: '/partners' }]}
        page="All partners"
      />
      <main className="mx-auto w-full max-w-7xl space-y-6 p-6">
        <div>
          <h1 className="font-semibold text-2xl tracking-tight">Partners</h1>
          <p className="text-muted-foreground text-sm">
            Estate agents who have used the Instant Offer tool — auto-created
            accounts, claimed dashboards, and explicitly registered partners.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: 'Partners', value: agents.length },
            {
              label: 'Total referrals',
              value: totalReferrals._sum.totalReferrals ?? 0,
            },
            {
              label: 'Total deals',
              value: totalDeals._sum.totalDeals ?? 0,
            },
            {
              label: 'Elite',
              value: agents.filter((a) => a.tier === 'elite').length,
            },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <p className="font-medium text-muted-foreground text-sm">
                {m.label}
              </p>
              <p className="mt-2 font-semibold font-serif text-4xl">
                {m.value}
              </p>
            </div>
          ))}
        </div>

        {agents.length === 0 ? (
          <div className="rounded-2xl border border-border border-dashed bg-card p-12 text-center">
            <p className="font-serif text-xl">No partners yet.</p>
            <p className="mt-2 text-muted-foreground text-sm">
              Agents are auto-created when they use the Instant Offer tool with
              role=agent.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-muted/40 font-medium text-muted-foreground text-sm">
                <tr>
                  <th className="px-5 py-3 text-left">Firm</th>
                  <th className="px-5 py-3 text-left">Contact</th>
                  <th className="px-5 py-3 text-left">Code</th>
                  <th className="px-5 py-3 text-left">Tier</th>
                  <th className="px-5 py-3 text-right">Referrals</th>
                  <th className="px-5 py-3 text-right">Deals</th>
                  <th className="px-5 py-3 text-left">Last login</th>
                  <th className="px-5 py-3 text-left">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {agents.map((a) => (
                  <tr key={a.id} className="hover:bg-muted/40">
                    <td className="px-5 py-3">
                      <p className="font-medium">{a.firmName}</p>
                      {a.postcode && (
                        <p className="text-muted-foreground text-xs">
                          {a.postcode}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <p>{a.contactName}</p>
                      <p className="text-muted-foreground text-xs">
                        <a
                          href={`mailto:${a.email}`}
                          className="hover:text-info-ink hover:underline"
                        >
                          {a.email}
                        </a>
                      </p>
                    </td>
                    <td className="px-5 py-3 text-xs tabular-nums">
                      {a.referralCode}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-medium text-xs capitalize ${TIER_TONE[a.tier] ?? TIER_TONE.partner}`}
                      >
                        {a.tier}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-medium">
                      {a.totalReferrals}
                    </td>
                    <td className="px-5 py-3 text-right">{a.totalDeals}</td>
                    <td className="px-5 py-3 text-muted-foreground text-xs">
                      {a.lastLoginAt
                        ? a.lastLoginAt.toLocaleDateString('en-GB')
                        : '—'}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground text-xs">
                      {a.createdAt.toLocaleDateString('en-GB')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="rounded-2xl border border-border bg-muted/40 p-5 text-muted-foreground text-sm">
          <strong className="text-muted-foreground">How tiers work:</strong>{' '}
          Partner (first referral completed), Preferred (3+ completions), Elite
          (10+ or 3 in 90 days). Tier upgrades are not yet automated — adjust
          the field manually for now.
        </div>
      </main>
    </>
  );
}
