import { Closing } from '@/components/page-parts';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { AGENT_SIDE_PUBLIC } from '@/lib/public-sections';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: "Why we won't buy any home · Kept",
  description:
    "Some companies will buy any home. We won't. Here's what we buy, what we don't, and what we recommend instead. UK direct-to-vendor cash buyer.",
  openGraph: {
    title: "Why we won't buy any home · Kept",
    description: 'What we buy, what we don’t, and who to talk to instead.',
    type: 'website',
  },
};

const SITUATIONS_WE_BUY: Array<{ k: string; b: string }> = [
  {
    k: 'Chain break',
    b: "Buyer pulled out at exchange. You've spent months getting there. We complete in weeks rather than months, which gives your onward move its best chance.",
  },
  {
    k: 'Mortgage refused',
    b: "The buyer's mortgage was declined late in the process. We buy with cash, so there is no lender to say no, and we complete in weeks rather than months.",
  },
  {
    k: 'Survey down-valuation',
    b: 'Your buyer wants money off after a low survey. We come and see the property ourselves, check it against what has sold nearby, and put our own offer in writing.',
  },
  {
    k: 'Probate',
    b: 'Executors in different places, and an empty home that still needs insuring and looking after. We agree the price now and complete once the grant arrives.',
  },
  {
    k: 'Repossession risk',
    b: 'Mortgage arrears building up. Speak to your lender and a free debt adviser first. If selling is the right answer, doing it yourself keeps the timing in your hands, and we can move quickly.',
  },
  {
    k: 'Problem property',
    b: "Knotweed, a short lease, cladding, structural trouble, unusual construction. Homes many lenders won't lend on. We buy as it is, and our offer reflects the risk we take on.",
  },
];

const SITUATIONS_WE_WONT_BUY: Array<{
  k: string;
  b: string;
  recommend: string;
}> = [
  {
    k: 'Working chain, no urgency',
    b: 'Your sale is progressing normally. The buyer is engaged, the surveys are clean, your mortgage offer is in. There is no fall-through risk.',
    recommend:
      'Stay with your high-street agent. The open market will get you more than we will, and the time difference will be measured in weeks, not months.',
  },
  {
    k: 'Testing the market for an aspirational price',
    b: "You've read what neighbours sold for online and want to see if anyone bites at a higher number. There's no urgency. There's no distress.",
    recommend:
      "Don't list with us. List with a high-street agent at the price you want, and reduce after 4–6 weeks if it doesn't move.",
  },
  {
    k: 'In family mediation, social services involvement, or live legal dispute',
    b: 'Selling a home that is the subject of an active legal process. Court orders. Disputed beneficiaries on a probate estate. Spouse in dispute over the marital home.',
    recommend:
      "Speak to a solicitor before you speak to any cash buyer, including us. A sale agreed while the ownership is in dispute can fall apart, and cost more than the speed saves. We'll happily review a deal once the legal position is settled.",
  },
  {
    k: 'A faster sale leaves you with debt you cannot service',
    b: 'You owe more than the property will fetch under any cash-buyer model. Selling fast does not solve the debt problem and may make it worse.',
    recommend:
      'Speak to free, regulated debt advice first. ' +
      'StepChange (stepchange.org) and Citizens Advice will work through your options without judgement. ' +
      'A property sale is only one of the levers. Talk to them before you talk to us.',
  },
];

const SITUATIONS_WE_BUY_FROM: Array<{
  situation: string;
  route: string;
  href: string;
}> = [
  // While the agent side is hidden (lib/public-sections.ts) these route to
  // the seller's own chain-break page instead of the agent form.
  {
    situation: 'Chain break / buyer pulled out',
    route: AGENT_SIDE_PUBLIC
      ? 'Use the save-the-sale form'
      : 'Start with the chain-break page',
    href: AGENT_SIDE_PUBLIC ? '/save-the-sale' : '/chain-break',
  },
  {
    situation: 'Mortgage refused / survey down-valued',
    route: AGENT_SIDE_PUBLIC
      ? 'Use the save-the-sale form'
      : 'Start with the chain-break page',
    href: AGENT_SIDE_PUBLIC ? '/save-the-sale' : '/chain-break',
  },
  {
    situation: 'Probate',
    route: 'Start with the executors’ guide',
    href: '/probate',
  },
  {
    situation: 'Problem property',
    route: 'Start with the problem-property page',
    href: '/problem-property',
  },
  {
    situation: 'Divorce or separation',
    route: 'Start with the separation page',
    href: '/separation',
  },
  // Free advice first, never our own form (docs/brand/KEPT.md, debt).
  {
    situation: 'Money trouble, or a lender threatening repossession',
    route: 'Speak to StepChange first. It is free',
    href: 'https://www.stepchange.org',
  },
];

export default function WhyWeWontBuyAnyHomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="rail pt-8 md:pt-14">
          <h1 className="t-display max-w-[20ch]">
            Some companies will buy any home.{' '}
            <span className="block font-normal text-leaf">We won&rsquo;t.</span>
          </h1>
          <p className="t-lead mt-6 max-w-[58ch]">
            We buy where speed and certainty matter more than the highest price.
            If that isn&rsquo;t your situation, the open market will probably
            get you more, and we&rsquo;ll tell you that for free.
          </p>
        </section>

        {/* The part the page is named after comes first. */}
        <section className="rail pt-16 md:pt-24" id="wont-buy">
          <h2 className="t-title max-w-[24ch] text-forest">
            When we&rsquo;ll tell you to talk to someone else.
          </h2>
          <p className="t-body mt-4 max-w-[62ch]">
            We make money when we buy properties we can resell or hold
            confidently. If your situation doesn&rsquo;t fit, our offer will be
            too low to be useful, or we won&rsquo;t make one at all.
          </p>
          <ul className="mt-8 border-hair border-t">
            {SITUATIONS_WE_WONT_BUY.map((s) => (
              <li
                className="grid gap-x-16 gap-y-4 border-hair border-b py-7 md:py-9 lg:grid-cols-2"
                key={s.k}
              >
                <div>
                  <h3 className="t-sub text-forest">{s.k}</h3>
                  <p className="t-body mt-2">{s.b}</p>
                </div>
                <div>
                  <p className="font-semibold text-[1rem] text-forest leading-[1.7]">
                    What we recommend instead
                  </p>
                  <p className="t-body mt-1.5">{s.recommend}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="sheet mt-16 bg-white md:mt-24">
          <div className="rail py-14 md:py-20">
            <h2 className="t-title">Where we&rsquo;re most useful.</h2>
            <ul className="mt-8 grid border-hair border-t md:grid-cols-2 md:gap-x-16">
              {SITUATIONS_WE_BUY.map((s) => (
                <li className="border-hair border-b py-6 md:py-7" key={s.k}>
                  <h3 className="t-sub">{s.k}</h3>
                  <p className="t-body mt-2">{s.b}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rail grid gap-x-16 gap-y-5 pt-16 md:pt-24 lg:grid-cols-[1fr_1.5fr]">
          <h2 className="t-title max-w-[16ch] text-forest">
            Why being choosy helps you.
          </h2>
          <div className="t-lead max-w-[62ch] space-y-4">
            <p>
              A firm that says it will buy anything can end up dropping its
              price just before exchange, once you have told everyone the house
              is sold. When the Office of Fair Trading looked at quick-sale
              buyers in 2013, that was one of the main concerns it found.
            </p>
            <p>
              We work the other way around. We say no to the deals we
              can&rsquo;t do well, and we put the rest in writing. You can walk
              away at no cost any time before exchange.
            </p>
            <p>
              The trade-off is honest:{' '}
              <strong className="font-semibold text-forest">
                our offer is below open-market value.
              </strong>{' '}
              The price reflects the speed and certainty of the transaction. If
              your situation doesn&rsquo;t need those things, you don&rsquo;t
              need us.
            </p>
          </div>
        </section>

        <section className="on-dark sheet mt-16 bg-forest text-white md:mt-24">
          <div className="rail py-14 md:py-20">
            <h2 className="t-title">Where to go from here.</h2>
            <ul className="mt-8 border-white/20 border-t">
              {[
                ...SITUATIONS_WE_BUY_FROM,
                {
                  situation: 'You owe more than the property would sell for',
                  route: 'Talk to StepChange first, it is free',
                  href: 'https://www.stepchange.org',
                },
              ].map((s) => (
                <li
                  className="grid gap-x-16 gap-y-0.5 border-white/20 border-b py-4 md:grid-cols-2 md:items-center md:py-5"
                  key={s.situation}
                >
                  <p className="font-semibold text-[1.0625rem]">
                    {s.situation}
                  </p>
                  <Link
                    className="inline-flex min-h-10 items-center text-[1.0625rem] text-leaf-light underline decoration-1 underline-offset-4 hover:decoration-2"
                    href={s.href}
                  >
                    {s.route}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <Closing href="/sell#offer">
          {AGENT_SIDE_PUBLIC && (
            <p>
              Estate agent reading this? The same applies on your side:{' '}
              <Link className="link" href="/agents">
                see the partner programme
              </Link>
              .
            </p>
          )}
        </Closing>
      </main>

      <SiteFooter disclaimer="Kept is a UK cash property buyer, not an FCA-authorised firm. We do not provide financial or legal advice. Seek independent legal and debt advice before accepting any offer. An offer can change for three reasons only: a serious defect the survey finds, a problem with the title, or information that turns out to be wrong." />
    </>
  );
}
