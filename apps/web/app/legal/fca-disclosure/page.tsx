import { WrittenPage, type WrittenSection } from '@/components/written-page';
import { brand } from '@repo/brand';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Regulatory status · Kept',
  description:
    'How Kept is regulated, what that means for you, and the legal footing of our cash offers.',
};

/** Change it with the words: it used to print today's date, every day. */
const LAST_UPDATED = '27 December 2026';

const SECTIONS: WrittenSection[] = [
  {
    id: 'who',
    title: 'A direct cash buyer, not a broker or intermediary.',
    body: (
      <>
        <p>
          Kept is the trading name of Bellwoods Lane Ventures Ltd, a UK private
          company registered in England &amp; Wales (Company No. 16454416) that
          buys residential property for its own account, using its own capital.
          We are not an estate agent, not a broker, not a mortgage lender, and
          not a member of any property portal.
        </p>
        <p>
          When we quote you a price, that price is an offer from us to buy, not
          an estimate of what someone else might pay. If you accept, we are the
          buyer.
        </p>
      </>
    ),
  },
  {
    id: 'fca',
    title: 'We are not authorised or regulated by the FCA.',
    body: (
      <>
        <p>
          The Financial Conduct Authority authorises firms that carry out
          regulated financial activities: lending, deposit-taking, insurance,
          investment advice. Buying a residential property with our own money is
          not a regulated activity, and we do not perform any activity that
          requires FCA authorisation.
        </p>
        <p>This means three practical things for you:</p>
        <ul>
          <li>
            The Financial Services Compensation Scheme does not apply to any
            transaction with us.
          </li>
          <li>
            The Financial Ombudsman Service cannot adjudicate disputes between
            us. The normal civil courts are the route.
          </li>
          <li>
            We do not and cannot offer financial or legal advice. You must take
            your own, independently.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'standards',
    title: 'Code-of-practice bodies we voluntarily follow.',
    body: (
      <>
        <p>
          Although cash property buyers are not FCA-regulated, there are
          voluntary industry bodies and statutory frameworks that govern how we
          operate. We are members of the Property Redress Scheme (PRS), a
          government-approved independent redress body, and voluntarily follow
          The Property Ombudsman code for seller-facing communications. We are
          HMRC-registered for AML supervision under the Money Laundering
          Regulations 2017. These commit us to, among other things: never making
          an offer we cannot honour, never reducing the price we confirm without
          one of three documented exceptions, and giving you clear written terms
          before you commit.
        </p>
      </>
    ),
  },
  {
    id: 'aml',
    title: 'We are HMRC-supervised for AML and we cover the seller side.',
    body: (
      <>
        <p>
          Property buyers are regulated businesses under the Money Laundering
          Regulations 2017. Kept is registered with HMRC for AML supervision.
          Every transaction includes Customer Due Diligence on the seller:
          identity verification, source of funds, risk assessment.
        </p>
        <p>
          When we work with an estate agent on a referral, we issue a written
          compliance receipt that confirms CDD has been carried out. The agent
          keeps it on file. It materially reduces their own exposure.
        </p>
      </>
    ),
  },
  {
    id: 'contract',
    title: 'What "binding" means here.',
    body: (
      <>
        <p>
          Our confirmed offers (issued in writing after a physical viewing) are
          binding upon us for seven days from the issue time-stamp. During that
          week, we may not withdraw without cause. We do not issue indicative
          offers: no figure reaches you before we have viewed the property.
        </p>
        <p>
          The offer is not binding upon you until you sign solicitors&rsquo;
          documents to sell. You may walk away at any point before exchange at
          no cost. We do not charge sellers any fee, ever.
        </p>
        <p>
          We may only revise the offer in three documented circumstances: where
          an independent RICS-panel survey identifies a material defect not
          visible or disclosed at viewing, where a title issue emerges during
          conveyancing that materially affects value, or where information
          provided about the property proves materially incorrect. If that
          happens, you may choose to accept the revision or walk away, and there
          is no penalty for the latter.
        </p>
      </>
    ),
  },
  {
    id: 'data',
    title: 'What we collect, and when.',
    body: (
      <>
        <p>
          Until you use a form on this site, we store nothing that identifies
          you. When you press Continue on the first step of the form, we keep
          your name, phone number and email so we can get back to you.
        </p>
        <p>
          When you request an offer, we persist the address, the answers you
          gave, and the resulting valuation for as long as the offer is live (a
          week) plus seven years for regulatory record-keeping thereafter. See
          our{' '}
          <Link href="/legal/privacy" className="underline">
            privacy notice
          </Link>{' '}
          for the full detail.
        </p>
      </>
    ),
  },
  {
    id: 'advice',
    title: 'Please take it.',
    body: (
      <>
        <p>
          Selling a house for cash below open-market value is often the right
          decision: probate, chain break, short lease, tenancy issues, speed of
          need. It is just as often the wrong one. We cannot tell you which you
          are. A solicitor can, a qualified financial adviser can, and often
          your estate agent can too.
        </p>
        <p>
          We will not pressure you to sign. If anyone from Kept ever does, email{' '}
          <a href={`mailto:${brand.email}`} className="underline">
            {brand.email}
          </a>{' '}
          and we will respond within two working days.
        </p>
      </>
    ),
  },
];

const COMPANY: Array<[string, React.ReactNode]> = [
  ['Legal name', 'Bellwoods Lane Ventures Ltd (trading as Kept)'],
  ['Registered in', 'England & Wales'],
  ['Company number', '16454416'],
  ['Registered office', '20 Wenlock Road, London N1 7GU'],
  [
    'Compliance contact',
    <a className="link" href={`mailto:${brand.email}`} key="email">
      {brand.email}
    </a>,
  ],
];

export default function FCADisclosurePage() {
  return (
    <WrittenPage
      intro="Cash property buying is an unregulated corner of the market. That is not a loophole we are exploiting. It is a fact we’d rather you understood up front. This page sets out, in ordinary language, what it means to do business with us."
      sections={SECTIONS}
      stamp={`Last updated ${LAST_UPDATED} · version 1.1`}
      title="Where we stand, written plainly."
    >
      <section className="border-hair border-t pt-8">
        <h2 className="t-sub text-forest">Company details</h2>
        <dl className="t-body mt-3">
          {COMPANY.map(([k, v]) => (
            <div className="grid py-1.5 sm:grid-cols-[13rem_1fr]" key={k}>
              <dt>{k}</dt>
              <dd className="font-medium text-forest">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="t-small mt-6">
          Nothing on this page constitutes financial or legal advice.
        </p>
      </section>
    </WrittenPage>
  );
}
