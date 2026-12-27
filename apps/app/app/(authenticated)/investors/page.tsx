import {
  feeLine,
  feeTotals,
  homeKind,
  interested,
  packLine,
  packState,
  seenWords,
} from '@/lib/investor-words';
import { aboutPounds, pounds } from '@/lib/money';
import { signedInOnly } from '@/lib/signed-in';
import { ukOn } from '@/lib/uk-time';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LinkRow } from '../components/link-row';
import { Nothing } from '../components/nothing';
import { Page, Panel, Section, Stat, Stats } from '../components/page-frame';
import { buttonStyle } from '../components/seller/button-style';
import { Pill } from '../components/tone';
import { Links } from './links';

export const metadata: Metadata = {
  title: 'Investors — Kept',
};

export const dynamic = 'force-dynamic';

const count = { select: { investorInterests: true } } as const;

/** The seller's name, number and address are never read here. */
const readHomes = () =>
  database.deal.findMany({
    where: { releasedForResale: true },
    orderBy: { releasedAt: 'desc' },
    select: {
      id: true,
      postcode: true,
      propertyType: true,
      bedrooms: true,
      estimatedMarketValuePence: true,
      resaleReason: true,
      resalePricePence: true,
      releasedAt: true,
      sourcingFeePence: true,
      sourcingFeeStatus: true,
      _count: count,
    },
  });

const readPacks = () =>
  database.investorPack.findMany({
    where: { status: { in: ['draft', 'live', 'closed'] } },
    orderBy: { updatedAt: 'desc' },
    select: {
      dealId: true,
      status: true,
      headline: true,
      pricePence: true,
      feePence: true,
      closesAt: true,
      sentCount: true,
      viewCount: true,
      deal: { select: { postcode: true, _count: count } },
    },
  });

type Home = Awaited<ReturnType<typeof readHomes>>[number];
type Pack = Awaited<ReturnType<typeof readPacks>>[number];

/** What it is, and how many investors want it. */
const Name = ({ n, children }: { n: number; children: ReactNode }) => (
  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
    <span>{children}</span>
    {n > 0 && <Pill tone="good">{interested(n)}</Pill>}
  </span>
);

const PackRow = ({ p, now }: { p: Pack; now: Date }) => (
  <LinkRow
    href={`/deals/${p.dealId}/pack`}
    title={<Name n={p.deal._count.investorInterests}>{p.headline}</Name>}
  >
    <span className="block">
      {packState(p, now)}. {p.deal.postcode}
    </span>
    <span className="block tabular-nums">{packLine(p)}</span>
  </LinkRow>
);

const HomeRow = ({ h, now }: { h: Home; now: Date }) => (
  <LinkRow
    href={`/deals/${h.id}#investors`}
    title={
      <Name n={h._count.investorInterests}>
        {homeKind(h.propertyType, h.bedrooms)}, {h.postcode}
      </Name>
    }
  >
    <span className="block tabular-nums">
      {[
        h.resalePricePence && `${pounds(h.resalePricePence)} to the investor`,
        h.estimatedMarketValuePence &&
          `Worth about ${aboutPounds(h.estimatedMarketValuePence)}`,
        feeLine(h.sourcingFeeStatus, h.sourcingFeePence),
      ]
        .filter(Boolean)
        .join('. ')}
    </span>
    <span className="block">
      {h.releasedAt && `Let go ${ukOn(h.releasedAt, now)}. `}
      {h.resaleReason}
    </span>
  </LinkRow>
);

/** What is out with investors, what it has earned, and who can see it. */
const InvestorsPage = async () => {
  await signedInOnly();
  const now = new Date();
  const [homes, packs, tokens] = await Promise.all([
    readHomes(),
    readPacks(),
    database.investorAccessToken.findMany({
      orderBy: [{ revoked: 'asc' }, { createdAt: 'desc' }],
    }),
  ]);
  const site = process.env.NEXT_PUBLIC_WEB_URL || 'http://localhost:3001';
  const { paid, owed, asked } = feeTotals(homes);
  const fees = (
    [
      ['Fees paid to us', paid],
      ['Agreed, not paid yet', owed],
      ['Asked for', asked],
    ] as const
  ).filter(([, pence]) => pence > 0);

  return (
    <Page
      title="Investors"
      intro="Homes we have offered to investors, and who can see them. They never see who is selling."
      className="gap-8"
    >
      {packs.length + homes.length === 0 && (
        <Nothing
          title="Nothing is out with investors."
          hint="Open a seller’s Details page and go to Investors. You can make a pack for a home we are buying, or pass on one we are not."
        >
          <Link href="/pipeline" className={`${buttonStyle(true)} px-5`}>
            Open the Pipeline
          </Link>
        </Nothing>
      )}
      {fees.length > 0 && (
        <Stats>
          {fees.map(([label, pence]) => (
            <Stat key={label} label={label} value={pounds(pence)} />
          ))}
        </Stats>
      )}
      {packs.length > 0 && (
        <Section
          title="Packs"
          intro="We are buying these, and offering them on at a price."
        >
          <Panel flush>
            {packs.map((p) => (
              <PackRow key={p.dealId} p={p} now={now} />
            ))}
          </Panel>
        </Section>
      )}
      {homes.length > 0 && (
        <Section
          title="Passed on"
          intro="We are not buying these. An investor can, for a fee."
        >
          <Panel flush>
            {homes.map((h) => (
              <HomeRow key={h.id} h={h} now={now} />
            ))}
          </Panel>
        </Section>
      )}
      <Links
        links={tokens.map((t) => ({
          id: t.id,
          name: t.label,
          email: t.email,
          url: `${site}/investors/${t.token}`,
          off: t.revoked,
          seen: seenWords(t.viewCount, t.lastViewedAt, now),
        }))}
      />
    </Page>
  );
};

export default InvestorsPage;
