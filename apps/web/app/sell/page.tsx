import { Eyebrow, Seal } from '@/components/brand';
import { ExampleTimeline } from '@/components/example-timeline';
import { FormBar } from '@/components/form/form-bar';
import { SellerForm } from '@/components/form/seller-form';
import { Closing, Fold, Steps } from '@/components/page-parts';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { SourceNote } from '@/components/source-note';
import { AGENT_SIDE_PUBLIC, METHODOLOGY_PUBLIC } from '@/lib/public-sections';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Selling your property shouldn’t be painful · Kept',
  description:
    'Sell without agency fees, complete in as little as two weeks, and trust that your written cash offer won’t change at the last minute. Every promise, kept.',
};

/* ————— Content, verbatim from the Aug 2026 design handoff —————
   The copy incorporates Beth Sims' editorial pass and is signed off; do not
   paraphrase. Two deliberate normalisations, both flagged at implementation:
   em dashes are replaced per the standing copy rule, and every promise
   string follows the handoff's NEWER promise chain (offer within two
   working days of viewing, held for a week) — the backend lock in
   packages/instant-offer matches. */

const STATS = [
  {
    stat: '~1 in 4',
    t: 'agreed sales collapse',
    note: '1',
    d: 'Roughly a quarter of sales agreed in England and Wales never reach completion.',
  },
  {
    stat: '4–6 months',
    t: 'from offer to keys',
    note: '2',
    d: 'The average conveyancing timeline, and it’s getting longer, not shorter.',
  },
  {
    stat: '1–1.5%',
    t: 'agent fee, plus VAT',
    note: '3',
    d: 'Paid by you on completion, even if the sale was long and painful.',
  },
];

const SITUATIONS: Array<{
  k: string;
  t: string;
  b: string;
  /** Every box opens its situation page (founder note, 18 Oct 2026). */
  href: string;
}> = [
  {
    href: '/probate',
    k: 'Probate',
    t: 'You’re the executor of an estate',
    b: 'There is a lot to carry, and the house is only part of it. We complete with speed and certainty, at whatever pace the grant allows, so you and your loved ones can move on and focus on the important things.',
  },
  {
    href: '/chain-break',
    k: 'Chain break',
    t: 'Your buyer pulled out',
    b: 'Months of work, undone weeks from the finish. We step in and hold the chain together so your onward move survives.',
  },
  {
    href: '/relocation',
    k: 'Relocation',
    t: 'You’re moving abroad or for work',
    b: 'Signatures across time zones, an empty house behind you, a life starting somewhere else. You sign once. We complete when you need us to.',
  },
  {
    href: '/separation',
    k: 'Divorce or separation',
    t: 'You need a clean break',
    b: 'Court-ordered timelines, a joint mortgage to clear, emotional weight. We move quietly and quickly. Solicitors talk to solicitors.',
  },
  // Founder copy, 9 Sep 2026: verbatim, typos corrected, the dash split
  // into two sentences per the copy rule. "Something else?" replaced the
  // earlier money door, so the StepChange signpost now lives only on the
  // won't-buy page until the dedicated distress page is built.
  {
    href: '/problem-property',
    k: 'Problem property',
    t: 'Your property has a problem or needs work',
    b: 'Major refurbishments, structural issues, knotweed. If your property has an issue that is causing you problems, we can complete quickly and allow you to put it behind you.',
  },
  {
    href: '/your-situation',
    k: 'Your situation',
    t: 'Something else?',
    b: 'If you need to move on quickly, quietly, and discreetly, we will tailor a process to meet whatever your unique needs are.',
  },
];

/** The same six pages, in a seller's own words, straight under the form. */
const REASONS = [
  { t: 'I’m an executor', href: '/probate' },
  { t: 'My buyer pulled out', href: '/chain-break' },
  { t: 'We’re separating', href: '/separation' },
  { t: 'I’m relocating', href: '/relocation' },
  { t: 'My property has a problem or needs work', href: '/problem-property' },
  { t: 'Something else?', href: '/your-situation' },
];

const STEPS = [
  {
    n: '01',
    t: 'You get in touch',
    when: 'We reply {reply}',
    d: 'Tell us the address and a little about your situation. Before we bother you for anything else, we pull what we can ourselves: Land Registry, EPC, planning.',
  },
  {
    n: '02',
    t: 'We come and see the property',
    when: 'At your convenience',
    d: 'We view every property before we price it. We tell you in advance what we are looking for, so there is nothing to prepare and nothing to dread.',
  },
  {
    n: '03',
    t: 'Our offer, in writing',
    when: 'Provided within two working days or fewer',
    d: 'The price we send is the price we complete at. We share the notes that informed the offer, and it stays valid for a week so you can take advice and talk it over with whoever you need to.',
  },
  {
    n: '04',
    t: 'Conveyancing and completion',
    when: 'At the pace you need',
    d: 'You’re free to choose your own solicitor. If you need help, we can recommend firms experienced in moving quickly. We’ll appoint ours immediately and cover our own legal costs. You can then track every step in real time through a live timeline, which you can share with anyone who needs an update.',
  },
];

const PROMISE_ROWS = [
  {
    k: 'No pressure',
    v: 'Receive a fair offer in writing and take up to a week to decide.',
  },
  {
    k: 'No price reduction',
    v: 'We do not renegotiate between issue and exchange. The only exceptions? A survey reveals a material defect not visible at viewing, a title issue emerges that significantly affects value, or information provided proves materially incorrect. In each case, you can walk away at no cost.',
  },
  {
    k: 'Your timeline',
    v: 'We work to the timeline that suits you. Fast when you need fast. Patient when you are waiting on a grant of probate, a court date, or the deeds to your next home.',
  },
  {
    k: 'Walk away free',
    v: 'Changed your mind? You are free to withdraw at any point before exchange with no penalty.',
  },
  {
    k: 'No hidden fees',
    v: 'Kept will never charge you a fee. You instruct your own solicitor and pay their costs; we pay ours.',
  },
];

const FAQ = [
  {
    q: 'Can I change my mind after I accept?',
    a: 'Yes. The offer is binding upon Kept for a week. It is not binding upon you until exchange of contracts. You can withdraw at any point before exchange at no cost.',
  },
  {
    q: 'What does it cost me?',
    a: 'There is no agent fee and no fee to us at any point. You instruct your own solicitor and pay their costs; we pay ours. That’s it.',
  },
  {
    q: 'What’s the catch?',
    a: 'There isn’t one. It’s simple: we’ll make you an offer that reflects the value of a committed cash buyer and a timeline that suits you, with no agency fees and no last-minute price drops. If the offer isn’t right for you, you’re free to walk away any time prior to exchange with no penalty.',
  },
  {
    q: 'How is the offer calculated?',
    a: `We pull every comparable sale within 0.5 miles of the property from HM Land Registry’s last 24 months, adjust for market trend, score the risk factors, then arrive at a figure we can commit to.${
      // Only true while the methodology page is live (lib/public-sections.ts).
      METHODOLOGY_PUBLIC ? ' The full methodology is published.' : ''
    }`,
  },
  {
    q: 'How quickly can you complete?',
    a: 'At the pace you need. We can complete in as little as two weeks, or take as long as your circumstances require if you are waiting on a grant of probate, a court date, or an onward purchase. We instruct solicitors as soon as you accept and share proof of funds straight away. Two weeks is the quickest it can be, not a promise for every home: searches and solicitors take the time they take, and we tell you as soon as something slows down.',
  },
  {
    q: 'Can the offer change later?',
    a: 'The price we confirm in writing is the price we complete at. The only exceptions are: (1) a structural survey reveals a material defect that was not visible or disclosed at viewing, (2) a title issue emerges during conveyancing that materially affects value, or (3) information provided about the property turns out to be materially incorrect. None of those apply? The price does not change.',
  },
  {
    q: 'Are you regulated?',
    a: 'Cash property buying is unregulated by the FCA. We are members of the Property Redress Scheme (PRS), a government-approved independent redress body. We voluntarily follow The Property Ombudsman code and are HMRC-registered for AML supervision. The independent verification links are on our regulatory status page.',
  },
];

const SOURCES = [
  'TwentyCi fall-through data, 2025.',
  'Typical UK residential conveyancing timeline from offer accepted to completion; your own transaction may be faster or slower.',
  'Typical UK high-street sole-agency fee range; your agent may charge more or less.',
  'Office of Fair Trading, quick house sales market study (OFT1499), August 2013. Last-minute price reductions were among the main concerns it raised, and firms later gave undertakings not to reduce an offer without a valid reason.',
];

/**
 * The home page. Order: what we do, the front door and the form; the six
 * reasons as short links, so a seller finds their own words early; why we
 * exist; the promise; the reasons in full; how it works; who we are wrong
 * for; questions.
 */
export default function SellPage() {
  return (
    <>
      <SiteHeader formHere />

      <main id="main">
        {/* ————— Top —————
            A phone reads down: words, the front door, the form. A computer
            has the words and the form on the left and the door, tall, on the
            right: it is the warmest thing we have, so it is never cropped to
            a strip (Sam asked "is it nicer?", 27 Dec 2026, and that was where
            it was not). The door sets the height and the form's card fills
            down to it, so both columns end on one line and the picture does
            not move between questions. Children are placed by hand. */}
        <section className="rail grid items-start gap-x-14 pt-8 md:pt-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)]">
          <div className="lg:col-start-1 lg:row-start-1">
            <h1 className="t-display">
              Selling your property shouldn&rsquo;t be painful.{' '}
              <span className="block font-normal text-leaf">
                We make sure it isn&rsquo;t<span className="text-wax">.</span>
              </span>
            </h1>
            <p className="t-lead mt-5 max-w-[46ch]">
              Sell without agency fees, complete in as little as two weeks, and
              trust that your written cash offer won&rsquo;t change at the last
              minute.
            </p>
            <p className="t-sub mt-4 text-forest">Every promise, kept.</p>
          </div>

          <figure className="relative mt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
            <Image
              alt="An open front door on a wet afternoon, hall light on, a packing box just inside"
              className="block h-[36svh] min-h-64 w-full rounded-[4px] object-cover object-[50%_34%] sm:h-[26rem] lg:h-[54.5rem]"
              height={1375}
              priority
              sizes="(max-width: 1024px) 100vw, 500px"
              src="/home/threshold.webp"
              width={1100}
            />
            <Seal className="-bottom-5 lg:-bottom-6 lg:-left-6 absolute right-5 h-16 w-16 bg-cream shadow-[0_14px_30px_-14px_rgba(31,51,43,0.5)] lg:right-auto lg:h-[5.5rem] lg:w-[5.5rem]" />
          </figure>

          <div className="mt-9 lg:col-start-1 lg:row-start-2 lg:mt-7 lg:grid lg:self-stretch">
            <SellerForm source="homepage_offer_form" />
          </div>
        </section>

        {/* ————— Find your own words ————— */}
        <section className="rail pt-14 md:pt-16" id="reasons">
          <h2 className="t-sub text-forest">Why are you selling?</h2>
          <ul className="mt-3 grid border-hair border-t md:grid-cols-2 md:gap-x-16">
            {REASONS.map((r) => (
              <li className="border-hair border-b" key={r.href}>
                <Link
                  className="group flex min-h-14 items-center justify-between gap-4 py-3 font-serif text-[1.1875rem] text-forest transition-colors duration-150 hover:text-leaf active:text-leaf"
                  href={r.href}
                >
                  {r.t}
                  <span
                    aria-hidden="true"
                    className="text-leaf transition-transform duration-200 group-hover:translate-x-1"
                  >
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* ————— Why we exist ————— */}
        <section className="sheet mt-20 bg-white md:mt-28" id="why">
          <div className="rail py-16 md:py-24">
            <Eyebrow>Why we exist</Eyebrow>
            <h2 className="t-title mt-3 max-w-[20ch]">
              The way we sell homes in this country is broken.
            </h2>

            <dl className="mt-10 grid gap-y-8 border-hair border-y py-8 md:grid-cols-3 md:gap-x-10 md:py-10">
              {STATS.map((s) => (
                <div className="flex flex-col" key={s.t}>
                  <dt className="order-2 mt-2">
                    <span className="block font-semibold text-[1.125rem] text-forest">
                      {s.t}
                      <SourceNote n={s.note} />
                    </span>
                    <span className="t-body mt-1.5 block max-w-[36ch]">
                      {s.d}
                    </span>
                  </dt>
                  <dd className="order-1 font-bold font-serif text-[2.5rem] text-forest leading-none tracking-[-0.02em]">
                    {s.stat}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="t-lead mt-10 grid gap-x-16 gap-y-4 lg:grid-cols-2">
              <p>
                Months of uncertainty. A fee for the privilege. And a one in
                four chance that after all of it, you are back where you
                started.
              </p>
              {/* Founder direction, 12 Sep 2026: sourced (note 4), so it
                  clears the verify-before-asserting rule. */}
              <p>
                A cash buyer should be the simple way out. Yet when the Office
                of Fair Trading looked at quick-sale buyers, the price dropping
                at the last minute was one of the main concerns it found.
                <SourceNote n="4" />
              </p>
            </div>

            <div className="mt-16 grid gap-x-16 gap-y-5 md:mt-20 lg:grid-cols-2">
              <h2 className="t-title max-w-[14ch]">
                Kept does things differently.
              </h2>
              <div className="t-lead space-y-4">
                <p>
                  We know there&rsquo;s more to a home than bricks and mortar.
                  Every property comes with lives lived, memories made and
                  reasons for moving on. That&rsquo;s why we built Kept: because
                  we don&rsquo;t just care about homes, we care about people.
                </p>
                <p>
                  When selling on the open market isn&rsquo;t right for you,
                  we&rsquo;re here to make things simpler. We&rsquo;ll treat you
                  with honesty and respect, give you a clear cash offer in
                  writing, and never reduce it at the last minute. That&rsquo;s
                  our promise: a promise made is a promise Kept.
                </p>
                <p>
                  <Link className="link" href="/about">
                    Read Kept&rsquo;s story
                  </Link>
                </p>
              </div>
            </div>

            <div className="mt-12 border-hair border-t">
              <Fold question="Where these figures come from">
                <ol className="t-small list-decimal space-y-1.5 pl-5">
                  {SOURCES.map((s, i) => (
                    <li
                      className="rounded-[2px] target:bg-soft"
                      id={`source-${i + 1}`}
                      key={s}
                    >
                      {s}
                    </li>
                  ))}
                </ol>
              </Fold>
            </div>
          </div>
        </section>

        {/* ————— Our promise ————— */}
        <section
          className="on-dark sheet relative mt-10 bg-forest text-white md:mt-14"
          id="promise"
        >
          <div className="rail grid gap-x-16 gap-y-10 py-16 md:py-24 lg:grid-cols-[1fr_1.5fr]">
            <div>
              <Eyebrow tone="light">Our promise</Eyebrow>
              <h2 className="t-title mt-3">
                No renegotiation.
                <span className="block font-normal text-leaf-light">
                  A promise Kept<span className="text-wax-light">.</span>
                </span>
              </h2>
              <p className="mt-5 max-w-[40ch] text-[1.0625rem] text-white/85 leading-[1.65]">
                For sellers, few things are more frustrating than a cash offer
                that drops at the last minute. With Kept, you&rsquo;ll always
                know where you stand.
              </p>
            </div>
            <dl className="border-white/20 border-t">
              {PROMISE_ROWS.map((row) => (
                <div
                  className="grid gap-x-8 gap-y-1.5 border-white/20 border-b py-5 md:grid-cols-[11rem_1fr] md:py-6"
                  key={row.k}
                >
                  <dt className="font-semibold text-[1.125rem] leading-snug">
                    {row.k}
                  </dt>
                  <dd className="text-[1.0625rem] text-white/85 leading-[1.65]">
                    {row.v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ————— Who we buy from ————— */}
        <section className="rail pt-20 md:pt-28" id="for-me">
          <Eyebrow>Who we buy from</Eyebrow>
          <h2 className="t-title mt-3 max-w-[24ch] text-forest">
            People who want certainty so they can focus on what matters most.
          </h2>
          <ul className="mt-9 grid border-hair border-t md:grid-cols-2 md:gap-x-16">
            {SITUATIONS.map((c) => (
              <li className="border-hair border-b" key={c.k}>
                <Link
                  className="group -mx-3 block h-full rounded-[4px] px-3 py-6 transition-colors duration-150 hover:bg-white active:bg-white md:py-7"
                  href={c.href}
                >
                  <div>
                    <p className="t-small">{c.k}</p>
                    <h3 className="t-sub mt-1 text-forest">{c.t}</h3>
                  </div>
                  <p className="t-body mt-2 max-w-[54ch]">{c.b}</p>
                  <p className="mt-3 font-semibold text-[1rem] text-leaf underline-offset-4 group-hover:underline">
                    Read more{' '}
                    <span
                      aria-hidden="true"
                      className="inline-block transition-transform duration-200 group-hover:translate-x-1"
                    >
                      →
                    </span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* ————— How it works ————— */}
        <section
          className="rail grid gap-x-16 gap-y-10 pt-20 md:pt-28 lg:grid-cols-[1fr_1.5fr]"
          id="how"
        >
          <div>
            <Eyebrow>How it works</Eyebrow>
            <h2 className="t-title mt-3 text-forest">
              Four steps. No surprises.
            </h2>
            <p className="t-body mt-5 max-w-[40ch]">
              We never price a home we have not visited, and all our offers are
              checked by a real person.
            </p>
            <ExampleTimeline className="mt-9 max-w-sm max-lg:hidden" />
          </div>
          <div>
            <Steps steps={STEPS} />
            <ExampleTimeline className="mt-9 lg:hidden" />
          </div>
        </section>

        {/* ————— Who we are wrong for ————— */}
        <section className="rail pt-20 md:pt-28">
          <div className="grid gap-x-16 gap-y-5 border-hair border-t pt-10 md:pt-14 lg:grid-cols-[1fr_1.5fr]">
            <h2 className="t-title max-w-[16ch] text-forest">
              When we&rsquo;re probably not the right answer.
            </h2>
            <div className="t-lead max-w-[62ch] space-y-4">
              <p>
                We focus on sellers who need to prioritise speed and certainty.
                We buy for cash, complete in weeks rather than months, charge no
                fee, and carry the risk of the sale falling through, and our
                offers reflect this.
              </p>
              <p>
                If you can wait months for the right buyer, or your property is
                in excellent condition and high demand, get in touch with a
                local agent first. If that&rsquo;s you, we&rsquo;ll say so.
              </p>
            </div>
          </div>
        </section>

        {/* ————— Questions ————— */}
        <section className="sheet mt-20 bg-soft md:mt-28" id="faq">
          <div className="rail grid gap-x-16 gap-y-8 py-16 md:py-24 lg:grid-cols-[1fr_1.5fr]">
            <div>
              <Eyebrow>Honest answers</Eyebrow>
              <h2 className="t-title mt-3">Questions sellers ask us most.</h2>
            </div>
            <div className="border-[#d3cab4] border-t [&_.fold]:border-[#d3cab4]">
              {FAQ.map((item) => (
                <Fold key={item.q} question={item.q}>
                  {item.a}
                </Fold>
              ))}
            </div>
          </div>
        </section>

        <Closing href="#offer">
          {AGENT_SIDE_PUBLIC && (
            <p>
              Or, if you&rsquo;re an estate agent with a chain coming apart:{' '}
              <Link className="link" href="/agents">
                the partner programme
              </Link>
              .
            </p>
          )}
        </Closing>
      </main>

      <SiteFooter />
      <FormBar label="Send us your details" />
    </>
  );
}
