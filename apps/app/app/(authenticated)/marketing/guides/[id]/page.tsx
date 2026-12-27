import { guideStands } from '@/lib/guide-words';
import { signedInOnly } from '@/lib/signed-in';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { Page } from '../../../components/page-frame';
import { type Check, Guide } from './guide';

/** Once for the page and its name in the tab. */
const loadGuide = cache((id: string) =>
  database.guidePost.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      h1: true,
      metaDescription: true,
      hook: true,
      bodyMarkdown: true,
      ctaLine: true,
      status: true,
      compliance: true,
      createdAt: true,
      publishedAt: true,
    },
  })
);

export async function generateMetadata({
  params,
}: { params: Promise<{ id: string }> }): Promise<Metadata> {
  await signedInOnly();
  const guide = await loadGuide((await params).id);
  return { title: `${guide?.title ?? 'A guide'} — Kept` };
}

export const dynamic = 'force-dynamic';

/**
 * One guide, whole: read it, change the words with the checker's notes beside
 * them, then put it on the website. Drawn here and not framed from the public
 * site: the framed version (Nov 2026) was refused by the browser in
 * production.
 */
const GuidePage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const { id } = await params;
  const guide = await loadGuide(id);
  if (!guide) {
    notFound();
  }
  return (
    <Page
      title={guide.title}
      back={{ title: 'Guides', url: '/marketing/guides' }}
      intro={guideStands(guide)}
    >
      <Guide
        // Published, taken down, put away: it starts again from what is stored.
        key={guide.status}
        id={guide.id}
        slug={guide.slug}
        status={guide.status}
        stored={{
          title: guide.title,
          h1: guide.h1,
          metaDescription: guide.metaDescription,
          hook: guide.hook ?? '',
          bodyMarkdown: guide.bodyMarkdown,
          ctaLine: guide.ctaLine,
        }}
        check={(guide.compliance ?? {}) as Check}
      />
    </Page>
  );
};

export default GuidePage;
