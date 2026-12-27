import { Eyebrow } from '@/components/brand';
import { Closing } from '@/components/page-parts';
import { ReplyTime } from '@/components/reply-time';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { METHODOLOGY_PUBLIC } from '@/lib/public-sections';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Kept’s story · Kept',
  description:
    'Why Kept exists: software does the maths, a person makes the promise. Who we are, how we work, and the promise we ask to be held to.',
};

/**
 * /about — "Kept's story". The homepage's founder section was removed on
 * editorial advice and replaced with a link here (Aug 2026 handoff), so this
 * page carries what that section carried: Anthony's photograph, the
 * "software does the maths, a person makes the promise" argument, and the
 * people-business framing. Copy is assembled from the signed-off homepage
 * strings; it makes no customer-outcome claims because there are none to
 * make yet.
 */
export default function AboutPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="rail pt-8 md:pt-14">
          <Eyebrow>Kept&rsquo;s story</Eyebrow>
          <h1 className="t-display mt-3">
            We don&rsquo;t just care about homes.{' '}
            <span className="block font-normal text-leaf">
              We care about people<span className="text-wax">.</span>
            </span>
          </h1>
          <div className="t-lead mt-8 grid gap-x-16 gap-y-4 lg:grid-cols-2">
            <p>
              We know there&rsquo;s more to a home than bricks and mortar. Every
              property comes with lives lived, memories made and reasons for
              moving on. That&rsquo;s why we built Kept: because we don&rsquo;t
              just care about homes, we care about people.
            </p>
            <p>
              When selling on the open market isn&rsquo;t right for you,
              we&rsquo;re here to make things simpler. We&rsquo;ll treat you
              with honesty and respect, give you a clear cash offer in writing
              and never reduce it at the last minute. That&rsquo;s our promise:
              a promise made is a promise Kept.
            </p>
          </div>
        </section>

        <section className="sheet mt-16 bg-white md:mt-24">
          <div className="rail grid items-center gap-x-16 gap-y-9 py-14 md:grid-cols-[18rem_1fr] md:py-20">
            <figure>
              <Image
                alt="Anthony Taylor of Kept"
                className="h-auto w-full max-w-72 rounded-[4px]"
                height={1349}
                sizes="288px"
                src="/team/anthony-taylor.jpg"
                width={900}
              />
              <figcaption className="t-small mt-3">
                Anthony Taylor, Kept
              </figcaption>
            </figure>
            <div>
              <Eyebrow>A person, not a pipeline</Eyebrow>
              <h2 className="t-title mt-3">
                Software does the maths.{' '}
                <span className="block font-normal text-leaf">
                  A person makes the promise.
                </span>
              </h2>
              <div className="t-lead mt-5 max-w-[58ch] space-y-4">
                <p>
                  Comparable sales, title records, market trend: the desk
                  research is automated, which is why it&rsquo;s fast. The
                  judgment isn&rsquo;t. No figure reaches you until one of us
                  has read it, checked it and put our name to it. Write to us
                  and it&rsquo;s Anthony who reads it, and answers <ReplyTime />
                  .
                </p>
                <p>
                  We view every property before we price it, and the price we
                  send is the price we complete at.
                  {/* "Published in full" is only true while the page is live. */}
                  {METHODOLOGY_PUBLIC && (
                    <>
                      {' '}
                      How we get to that figure is{' '}
                      <Link className="link" href="/instant-offer/methodology">
                        published in full
                      </Link>
                      .
                    </>
                  )}{' '}
                  If the open market is the better route for you, we&rsquo;ll
                  say so.
                </p>
              </div>
            </div>
          </div>
        </section>

        <Closing href="/sell#offer">
          <p>
            We reply <ReplyTime />. No figure until we&rsquo;ve stood in the
            house.
          </p>
        </Closing>
      </main>
      <SiteFooter />
    </>
  );
}
