import { CHECKED, guideStands } from '@/lib/guide-words';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DidNotLoad } from '../../components/did-not-load';
import { FoldRow } from '../../components/fold-row';
import { LinkRow } from '../../components/link-row';
import { Nothing } from '../../components/nothing';
import { Panel, Section } from '../../components/page-frame';
import { ShowMore } from '../../components/show-more';
import { MarketingPage } from '../frame';
import { WriteGuide } from './write-guide';

export const metadata: Metadata = {
  title: 'Guides — Kept',
  description: 'Guides for the website: written weekly, published by you.',
};

export const dynamic = 'force-dynamic';

const FIRST = 10;

const load = () =>
  database.guidePost.findMany({
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      id: true,
      title: true,
      status: true,
      createdAt: true,
      publishedAt: true,
      compliance: true,
    },
  });

type Guide = Awaited<ReturnType<typeof load>>[number];

const verdict = (g: Guide) =>
  CHECKED[
    (g.compliance as { overallVerdict?: string } | null)?.overallVerdict ?? ''
  ];

function GuideRow({ guide, now }: { guide: Guide; now: Date }) {
  const unread = guide.status === 'draft';
  return (
    <LinkRow href={`/marketing/guides/${guide.id}`} title={guide.title}>
      {guideStands(guide, now)}
      {unread && verdict(guide)?.look && '. A few things to change first'}
    </LinkRow>
  );
}

/**
 * Every guide the weekly job has written. A row opens it, and everything you
 * can do with one is on its own page: read, change the words, publish.
 */
const GuidesPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const now = new Date();
  const guides = await load().catch((err) => {
    console.error('[guides] could not be read', err);
    return null;
  });
  const which = (...status: Guide['status'][]) =>
    (guides ?? []).filter((g) => status.includes(g.status));
  const toRead = which('draft', 'approved');
  const live = which('published').sort(
    (a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)
  );
  const away = which('archived');

  return (
    <MarketingPage now="guides" actions={<WriteGuide />}>
      {guides === null && <DidNotLoad>The guides did not load.</DidNotLoad>}
      {guides && toRead.length === 0 && (
        <Nothing
          title="No guide to read."
          hint="The app writes one every Saturday morning. Nothing goes on the website until you publish it."
        />
      )}
      {toRead.length > 0 && (
        <Section title="To read">
          <Panel flush>
            {toRead.map((g) => (
              <GuideRow key={g.id} guide={g} now={now} />
            ))}
          </Panel>
        </Section>
      )}
      {live.length > 0 && (
        <Section title="On the website">
          <Panel flush>
            <ShowMore first={FIRST} what="guides">
              {live.map((g) => (
                <li key={g.id} className="border-t first:border-t-0">
                  <GuideRow guide={g} now={now} />
                </li>
              ))}
            </ShowMore>
          </Panel>
        </Section>
      )}
      {away.length > 0 && (
        <Panel flush>
          <FoldRow
            title="Put away"
            status={`${away.length} we did not use, or took down`}
          >
            <div className="-mx-5 -mt-1 -mb-6 border-t">
              {away.map((g) => (
                <GuideRow key={g.id} guide={g} now={now} />
              ))}
            </div>
          </FoldRow>
        </Panel>
      )}
    </MarketingPage>
  );
};

export default GuidesPage;
