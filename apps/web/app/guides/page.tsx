import { Button } from '@/components/brand';
import { ReplyTime } from '@/components/reply-time';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { brand } from '@repo/brand';
import { database } from '@repo/database';
import type { Metadata } from 'next';
import Link from 'next/link';

// Published guides change when the founder clicks Publish, not on deploy.
// Five minutes is the same window the situation pages use.
export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Guides for sellers, executors and agents · Kept',
  description:
    'Plain answers to the questions people ask before they sell: probate, a broken chain, a property that needs work, a date that cannot move.',
  alternates: { canonical: `${brand.url}/guides` },
};

const SEGMENT_LABEL: Record<string, string> = {
  probate: 'Probate',
  chain_break: 'Broken chain',
  separation: 'Separation',
  relocation: 'Relocation',
  distress: 'Financial difficulty',
  problem_property: 'Problem property',
  agent: 'For agents',
};

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/**
 * /guides — the index of published guides. One evergreen question per
 * guide; the list is short on purpose and grows by one a week at most.
 */
export default async function GuidesIndexPage() {
  const guides = await database.guidePost
    .findMany({
      where: { status: 'published' },
      orderBy: { publishedAt: 'desc' },
      select: {
        slug: true,
        title: true,
        metaDescription: true,
        segment: true,
        publishedAt: true,
      },
    })
    .catch(() => []);

  return (
    <>
      <SiteHeader />
      <main className="rail pt-8 pb-20 md:pt-14 md:pb-28" id="main">
        <h1 className="t-display max-w-[18ch]">
          The questions people ask before they sell.
        </h1>
        <p className="t-lead mt-5 max-w-[54ch]">
          Plain answers, written to be read on a phone at eleven at night. Where
          a cash sale is not the right call, we say so.
        </p>

        {guides.length === 0 ? (
          <p className="t-lead mt-12 border-hair border-t pt-8">
            The first guide is on its way. In the meantime, the{' '}
            <Link className="link" href="/probate">
              probate guide
            </Link>{' '}
            answers the most common one.
          </p>
        ) : (
          <ul className="mt-10 border-hair border-t md:mt-14">
            {guides.map((g) => (
              <li className="border-hair border-b" key={g.slug}>
                <Link
                  className="group -mx-3 grid gap-x-16 gap-y-1 rounded-[4px] px-3 py-6 transition-colors duration-150 hover:bg-white md:grid-cols-[13rem_1fr] md:py-8"
                  href={`/guides/${g.slug}`}
                >
                  <p className="t-small md:pt-1">
                    {SEGMENT_LABEL[g.segment] ?? 'Guide'}
                    {g.publishedAt && (
                      <span className="max-md:before:content-['_·_'] md:block">
                        {dateFmt.format(g.publishedAt)}
                      </span>
                    )}
                  </p>
                  <div className="min-w-0">
                    <h2 className="t-sub text-forest group-hover:text-leaf md:text-[1.5rem]">
                      {g.title}
                    </h2>
                    <p className="t-body mt-2 max-w-[62ch]">
                      {g.metaDescription}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <section className="mt-14">
          <p className="t-lead max-w-[46ch]">
            None of these fit? Tell us your situation and a person will reply{' '}
            <ReplyTime />.
          </p>
          <Button className="mt-5 max-sm:w-full" href="/sell#offer">
            Send us your details
          </Button>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
