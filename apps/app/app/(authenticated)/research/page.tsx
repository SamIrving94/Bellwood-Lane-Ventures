import { auth } from '@repo/auth/server';
import { getAccountCredits } from '@repo/property-data';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../components/header';
import { ConciergeChat } from './concierge-chat';

export const metadata: Metadata = {
  title: 'Research — Kept',
  description:
    'Ask George — PropertyData’s AI assistant — anything about the UK property market.',
};

export const dynamic = 'force-dynamic';

const SUGGESTED_PROMPTS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Comparable evidence',
    prompt:
      'Pull recent comparable sold prices and £/sqft trends in postcode SK4 3HQ for terraced houses. Summarise in three bullet points.',
  },
  {
    label: 'Active agents in a postcode',
    prompt:
      'List the five estate agents with the most active listings in postcode M14 in the last 30 days, with phone numbers if available.',
  },
  {
    label: 'Risk profile of an address',
    prompt:
      'Give me the risk profile (flood, planning history, conservation, listed status) for postcode W14 9JH.',
  },
  {
    label: 'Resale viability',
    prompt:
      'For postcode SK4 3HQ — what’s the demand score, days-on-market, and 5-year capital growth? Worth holding or flipping?',
  },
  {
    label: 'Market intel briefing',
    prompt:
      'Write a 150-word weekly market briefing for our agent partners, drawing on national-data and any major trend you spot.',
  },
];

export default async function ResearchPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const credits = await getAccountCredits().catch(() => null);
  const remaining = credits?.result?.credits_remaining ?? null;
  const total = credits?.result?.credits_total ?? null;
  const plan = credits?.result?.plan ?? null;

  return (
    <>
      <Header
        pages={[{ title: 'Research', url: '/research' }]}
        page="Concierge"
      />
      <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-semibold text-2xl tracking-tight">
              Kept Concierge
            </h1>
            <p className="max-w-2xl text-muted-foreground text-sm">
              Ask George anything about UK property — comps, demand, agents,
              flood risk, planning history. Powered by PropertyData&rsquo;s AI
              on top of 60+ live data feeds. Co-founders + Paperclip share the
              same brain.
            </p>
          </div>
          {remaining !== null && (
            <div className="rounded-2xl border border-warn-line bg-warn-soft px-5 py-3">
              <p className="font-medium text-sm text-warn-ink">
                {plan ? `${plan} plan` : 'PropertyData credits'}
              </p>
              <p className="mt-1 font-semibold font-serif text-2xl text-warn-ink">
                {remaining.toLocaleString('en-GB')}
                {total !== null && (
                  <span className="ml-1 font-normal text-base text-warn-ink">
                    / {total.toLocaleString('en-GB')}
                  </span>
                )}
              </p>
              <p className="text-warn-ink text-xs">remaining this period</p>
            </div>
          )}
        </div>

        <ConciergeChat suggestedPrompts={SUGGESTED_PROMPTS} />

        <div className="rounded-2xl border border-border bg-muted/40 p-5">
          <p className="font-medium text-muted-foreground text-sm">
            What this is good for
          </p>
          <ul className="mt-3 space-y-1.5 text-muted-foreground text-sm">
            <li>
              · <strong>Pre-offer underwriting</strong> — risk, comps, demand in
              one go
            </li>
            <li>
              · <strong>Agent prospecting</strong> — find active firms in any
              postcode
            </li>
            <li>
              · <strong>Resale strategy</strong> — yield, growth, demand for
              hold-vs-flip
            </li>
            <li>
              · <strong>Market intel</strong> — weekly briefings to send to
              agent partners
            </li>
            <li>
              · <strong>Investor packs</strong> — synthesise yield + comps +
              risk into a one-pager
            </li>
          </ul>
          <p className="mt-3 text-muted-foreground text-xs">
            Heavy lifting is wired into the offer engine separately — see{' '}
            <code className="rounded bg-card px-1 py-0.5">
              docs/setup/propertydata.md
            </code>
            . This is the chat surface for ad-hoc questions.
          </p>
        </div>
      </main>
    </>
  );
}
