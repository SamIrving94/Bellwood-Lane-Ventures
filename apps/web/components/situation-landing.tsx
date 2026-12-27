import { Eyebrow, Seal } from '@/components/brand';
import { FormBar } from '@/components/form/form-bar';
import {
  type QualifyingQuestion,
  SellerForm,
} from '@/components/form/seller-form';
import { Closing, Steps } from '@/components/page-parts';
import { Say } from '@/components/reply-time';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { METHODOLOGY_PUBLIC } from '@/lib/public-sections';
import { SITUATION_CONTENT, type SituationKey } from '@/lib/situation-content';
import { brand } from '@repo/brand';
import {
  type FAQPage,
  JsonLd,
  type Organization,
  type WithContext,
} from '@repo/seo/json-ld';
import Image from 'next/image';
import Link from 'next/link';

/**
 * The page behind each reason for selling (/probate, /chain-break and the
 * rest), and the ad page. Words beside the form; then where we fit, the
 * steps, the questions with their answers in full (these pages answer, they
 * don't fold), who we are wrong for, and a way back to the form. The words
 * live in lib/situation-content.ts and are signed off.
 */

export function SituationLanding({
  situationKey,
  adPage,
}: {
  situationKey: SituationKey;
  /**
   * An ad-only copy of the page (e.g. /inherited): its own source tag and
   * extra qualifying questions at the end of the form. The page itself must
   * be noindex and stay out of site-map.ts. (Every situation page asks
   * contact details first, every field required: founder, 15 Dec 2026.)
   */
  adPage?: { source: string; questions: QualifyingQuestion[] };
}) {
  const c = SITUATION_CONTENT[situationKey];
  // Structured data for search and AI assistants. The FAQ is the same signed-off
  // copy the page shows (never a separate version), so what an assistant quotes
  // is what a visitor reads. Organization carries no claims beyond who we are.
  const faqLd: WithContext<FAQPage> = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: c.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  const orgLd: WithContext<Organization> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: brand.name,
    legalName: brand.legalName,
    url: brand.url,
  };
  return (
    <>
      <JsonLd code={faqLd} />
      <JsonLd code={orgLd} />
      <SiteHeader bare={Boolean(adPage)} formHere />

      <main id="main">
        <section className="rail grid items-start gap-x-16 pt-8 md:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:grid-rows-[auto_1fr]">
          <div className="lg:col-start-1 lg:row-start-1">
            <Eyebrow>{c.eyebrow}</Eyebrow>
            <h1 className="t-display mt-3">
              {c.h1a}{' '}
              <span className="block font-normal text-leaf">{c.h1b}</span>
            </h1>
            <p className="t-lead mt-5 max-w-[52ch]">
              <Say>{c.sub}</Say>
            </p>
            {c.disclaimer && (
              <p className="t-small mt-4 max-w-[60ch]">{c.disclaimer}</p>
            )}
          </div>

          {c.photo && (
            <figure className="mt-6 lg:col-start-1 lg:row-start-2 lg:mt-10">
              <Image
                alt="An open front door on a wet afternoon, hall light on, a packing box just inside"
                className="block h-[15vh] min-h-28 w-full rounded-[4px] object-cover object-[50%_36%] sm:h-72 lg:h-80"
                height={1375}
                priority
                sizes="(max-width: 1024px) 100vw, 640px"
                src="/home/threshold.webp"
                width={1100}
              />
            </figure>
          )}

          <div className="mt-7 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
            <SellerForm
              questions={adPage?.questions}
              situation={c.situation}
              source={
                adPage?.source ?? `landing_${situationKey.replace('-', '_')}`
              }
              triggerLabel={c.triggerLabel}
            />
          </div>

          {/* Without a picture the words end well above the form, so the
              promise goes in the space (founder note, 18 Oct 2026). */}
          {!c.photo && (
            <OfferNote className="mt-10 lg:col-start-1 lg:row-start-2" />
          )}
        </section>

        <section className="rail pt-20 md:pt-28">
          <div className="grid gap-x-16 gap-y-5 lg:grid-cols-2">
            <h2 className="t-title max-w-[20ch] text-forest">{c.fitTitle}</h2>
            <p className="t-lead">{c.fitBody}</p>
          </div>
          <ul className="mt-10 grid gap-x-10 border-hair border-t md:grid-cols-3 md:pt-8">
            {c.cards.map((card) => (
              <li
                className="py-6 max-md:border-hair max-md:border-b md:py-0"
                key={card.t}
              >
                <h3 className="t-sub text-forest">{card.t}</h3>
                <p className="t-body mt-2">{card.d}</p>
              </li>
            ))}
          </ul>
          {c.photo && <OfferNote className="mt-12 md:mt-16" />}
        </section>

        <section className="sheet mt-20 bg-white md:mt-28">
          <div className="rail grid items-start gap-x-16 gap-y-8 py-16 md:py-24 lg:grid-cols-[1fr_1.7fr]">
            <div className="lg:sticky lg:top-28">
              <Eyebrow>{c.stepsEyebrow}</Eyebrow>
              <h2 className="t-title mt-3">{c.stepsTitle}</h2>
            </div>
            <Steps steps={c.steps} />
          </div>
        </section>

        <section className="rail pt-20 md:pt-28">
          <Eyebrow>Honest answers</Eyebrow>
          <h2 className="t-title mt-3 text-forest">{c.qaTitle}</h2>
          <dl className="mt-8 border-hair border-t">
            {c.faqs.map((f) => (
              <div
                className="grid gap-x-16 gap-y-2 border-hair border-b py-7 lg:grid-cols-[1fr_1.7fr]"
                key={f.q}
              >
                <dt className="t-sub text-forest">{f.q}</dt>
                <dd className="t-body max-w-[68ch]">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="sheet mt-20 bg-soft md:mt-28">
          <div className="rail grid gap-x-16 gap-y-5 py-14 md:py-20 lg:grid-cols-[1fr_1.7fr]">
            <div>
              <Eyebrow tone="wax">The honest version</Eyebrow>
              <h2 className="t-title mt-3">{c.honestTitle}</h2>
            </div>
            <div className="t-lead max-w-[64ch] space-y-4 lg:pt-9">
              <p>{c.honestBody}</p>
              <p>
                {/* "Published" is only true while the methodology page is live. */}
                {METHODOLOGY_PUBLIC ? (
                  <>
                    Our figure is below open-market value by design, and our{' '}
                    <Link className="link" href="/instant-offer/methodology">
                      full methodology is published
                    </Link>{' '}
                    so you can see exactly how we get there.
                  </>
                ) : (
                  'Our figure is below open-market value by design.'
                )}
              </p>
            </div>
          </div>
        </section>

        <Closing href="#offer" label={c.ctaLabel}>
          <p>
            Cash property buying is not regulated by the FCA. What that means
            for you is set out plainly on our{' '}
            <Link className="link" href="/legal/fca-disclosure">
              regulatory status page
            </Link>
            .
          </p>
        </Closing>
      </main>

      <SiteFooter />
      <FormBar label={c.ctaLabel} />
    </>
  );
}

/** What the offer is, before there is one: three plain facts and the seal. */
function OfferNote({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative rounded-[4px] border border-hair bg-white px-6 py-6 text-forest sm:px-8 ${className}`}
    >
      <Seal className="-top-6 absolute right-6 h-16 w-16 bg-cream" />
      <h2 className="t-sub pr-20">The offer you&rsquo;ll receive</h2>
      <ul className="mt-3 grid gap-y-1.5">
        {['Seen in person first.', 'Put in writing.', 'Held for a week.'].map(
          (line) => (
            <li
              className="flex items-center gap-2.5 text-[1.125rem]"
              key={line}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-wax"
              />
              {line}
            </li>
          )
        )}
      </ul>
      <p className="t-body mt-3">What we write down is what we complete at.</p>
    </div>
  );
}
