import { CookieSettingsButton } from '@/components/cookie-consent';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { brand } from '@repo/brand';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: `Privacy notice · ${brand.name}`,
  description:
    'What personal data we collect when you ask us for an offer, why we hold it, who processes it, how long we keep it, and the rights you have over it.',
};

/**
 * The privacy notice.
 *
 * Two things converged here. This page was a dead link from the regulatory
 * page while the site told visitors "ICO-registered as a data controller" —
 * a UK GDPR transparency gap, not merely a 404. And the wording is written
 * against what the code actually does (the quote route, the partner
 * magic-link flow, the WhatsApp intake bridge and the track timeline), not
 * lifted from a template: every processor named below is one we really call,
 * and the retention periods are the ones our AML duty actually imposes.
 *
 * The registered-entity facts (company number, registered office) are
 * verified against Companies House, 2026-07-31. Kept is not registered with
 * the ICO (founder, 29 Nov 2026), so no page may claim it: no registration
 * number here and no "ICO registered" anywhere else on the site. The right to
 * complain to the ICO, below, stands either way.
 *
 * v1.1 (Oct 2026) adds Google Analytics; v1.2 adds advertising cookies
 * (Google Ads tag + Meta Pixel) for the paid channels. Some claims below
 * depend on account settings, not just code — keep them true, or change
 * this page in the same breath:
 *   - GA4 data retention: 2 months (the default)
 *   - GA4 Google signals: OFF
 *   - Meta Events Manager → advanced matching: ON from v1.5 (see below)
 *   - Google Ads → enhanced conversions: ON from v1.5 (see below)
 * Google Tag Manager (GTM-WNM6MJGZ) may only run tools this page
 * already names: add a tag in GTM and you must add it here first. The consent gate and the private-URL guard live in
 * components/cookie-consent.tsx.
 *
 * v1.3 adds PostHog in the always-on tier. That placement rests on the
 * config in app/layout.tsx: memory-only persistence, no autocapture, no
 * session recording, ip: false, and the same PRIVATE_PATHS redaction Google
 * gets. Loosen any of those and PostHog moves behind the analytics consent.
 *
 * v1.4: GTM loads only after advertising consent, because it carries the
 * ad manager's Meta Pixel (it used to load on analytics consent too).
 *
 * v1.5 (founder decision, 24 Oct 2026: ad matching is essential after the
 * iOS tracking changes). With advertising consent, a form sent on the site
 * passes Google and Meta a hashed email, phone and name (Google also gets
 * the postcode, which its address match needs in the clear). Never the
 * property, the situation or anything typed in a free-text box. The old
 * promise "they never see what you type into our forms" is withdrawn, and
 * the banner (consent v3) names the matching before anyone accepts. Also
 * new: private journey pages count for audiences under a stand-in address
 * (/journey/offer-letter etc.), never the link. Both live in
 * components/cookie-consent.tsx.
 *
 * v1.6 (Nov 2026): a form sent on the site also saves how the sender found
 * us (advert, search or other site, and the first page they opened), so the
 * dashboard can say which adverts lead to enquiries. It stays with us; it is
 * not sent to Google or Meta. It rests on two things in lib/lead-source.ts
 * and packages/analytics/lead-source.ts: nothing is stored on the device
 * (memory only, so no consent is asked), and the ad click id's value is
 * dropped (only which kind was there is kept). Change either and this page
 * changes first.
 *
 * v1.7 (Nov 2026): Kept in ChatGPT and Claude (apps/plugin). Its tools
 * store nothing a user types and take no personal details: a seller who
 * wants an offer gets a link to our own form (founder, link only, 28 Nov
 * 2026). The link names the assistant in utm_source, saved with the form
 * like any other source. Its logs hold the tool, the assistant, the outcome
 * and the time, never the inputs (apps/plugin/lib/usage.ts). Widen any of
 * that and this page changes first.
 *
 * v1.8 (29 Nov 2026, founder): the AI processor is OpenRouter, which the
 * code has used for every model call since 3 Oct 2026 (docs/LLM-ROUTING.md);
 * the Anthropic line was stale. The ICO registration sentence is removed:
 * Kept is not registered with the ICO.
 * The training claim is not restated: it holds only where a route has
 * PII-safe pinning ticked in Settings → AI models, so add it back only
 * once every route that sees enquiry details has it.
 *
 * v1.9 (20 Dec 2026, founders): calls and texts. The first text and the
 * text assistant now send by themselves (docs/SMS.md, packages/sms), so
 * this page says so, names Twilio, and says the texts are about the
 * enquiry only (PECR service messages, never marketing). Every seller form
 * carries the same promise in one line (components/contact-consent.tsx),
 * which links to #texts here. Start sending anything else by text and both
 * change first. Also: the trading company is now WE ARE KEPT LTD
 * (17577543), verified on Companies House 2026-12-20; it comes from
 * @repo/brand.
 */
const LAST_UPDATED = '20 December 2026';
const VERSION = '1.9';

/** Verified against the Companies House register, 2026-12-20. */
const REGISTERED_OFFICE = '20 Wenlock Road, London N1 7GU';

/** The mailbox a person actually reads — same contact as the regulatory page. */
const CONTACT_EMAIL = `anthony@${brand.domain}`;

const SECTIONS: Array<{
  id: string;
  eyebrow: string;
  title: string;
  body: React.ReactNode;
}> = [
  {
    id: 'who',
    eyebrow: 'Who is responsible',
    title: 'We are the controller of the data on this site.',
    body: (
      <>
        <p>
          {brand.name} is the trading name of {brand.legalName}, registered in
          England &amp; Wales (Company No. {brand.companyNumber}, registered
          office {REGISTERED_OFFICE}). We decide why and how your personal data
          is used, which makes us the data controller under UK GDPR.
        </p>
        <p>
          Questions, requests, or complaints about your data:{' '}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We aim to
          answer within one month, which is the statutory limit.
        </p>
      </>
    ),
  },
  {
    id: 'what',
    eyebrow: 'What we collect',
    title: 'Only what an offer actually requires.',
    body: (
      <>
        <p>
          When you ask us for an offer, through a form on this site, by email,
          by text or by WhatsApp, we ask for and store:
        </p>
        <ul>
          <li>
            <strong>The property.</strong> Address, postcode, type, bedrooms,
            your rating of its condition, your situation (probate, chain break
            and so on), your timescale, and an asking price if you give one.
          </li>
          <li>
            <strong>You.</strong> Name, email address, and phone number if you
            provide it. Your relationship to the property (seller, agent,
            solicitor), and if you are an agent, your firm name.
          </li>
          <li>
            <strong>Anything you type in a free-text field</strong>, including
            messages sent from a deal timeline page, by text or over WhatsApp.
          </li>
          <li>
            <strong>How you found us.</strong> When you send a form on this
            site, we keep a note of what brought you here: one of our adverts, a
            search, or a link on another site, and the first page you opened. It
            is read from that page&rsquo;s address, not from a cookie, and we do
            not keep the code an advertiser attaches to your click. If a link
            from ChatGPT or Claude brought you here, we note which.
          </li>
        </ul>
        <p>
          <strong>If you use {brand.name} in ChatGPT or Claude</strong>, its
          tools work out an answer from what you type and store none of it. They
          never ask for your name or contact details: to ask us for an offer,
          you use the form on this site. Our logs record which tool ran and
          which assistant it came from, never what you typed. The conversation
          itself is held by OpenAI or Anthropic under their own privacy terms,
          not by us.
        </p>
        <p>
          Before you submit anything, the address-lookup box passes what you
          type to Ordnance Survey to find matching addresses. We do not record
          those searches.
        </p>
        <p>
          We also enrich the property (not you) from public and licensed
          sources: HM Land Registry sold prices, the EPC register, and property
          market data. That is about the building, not about your household.
        </p>
        <p>
          <strong>If you accept analytics cookies</strong>, Google Analytics
          records how you use the site: the pages you view, roughly where you
          are (town or region, not your address), your device and browser, and
          the site that sent you.
        </p>
        <p>
          <strong>If you accept advertising cookies</strong>, Google and Meta
          record which of our pages you visit and which of our adverts, if any,
          brought you here. They link this to cookies in your browser, which is
          how they can later show you our adverts on their own sites and apps.
        </p>
        <p>
          <strong>If you accept advertising cookies and send us a form</strong>,
          we also give Google and Meta a scrambled copy (a &ldquo;hash&rdquo;)
          of your email address, phone number and name. Google also gets your
          postcode. They compare it with the details on accounts they already
          hold, so they can tell that an advert led to an enquiry, and keep
          people who have already been in touch out of, or in, the audiences for
          our adverts. They do not get your address, anything about the property
          or your situation, or anything you write in a message box.
        </p>
        <p>
          Private pages, such as your offer or timeline link, are counted under
          a stand-in address (for example{' '}
          <span className="font-mono text-[14px]">/journey/offer-letter</span>
          ). Google and Meta never see the link itself. If you say no, none of
          this is collected or sent.
        </p>
        <p>
          <strong>We do not</strong> buy marketing lists or sell your data.
        </p>
      </>
    ),
  },
  {
    id: 'why',
    eyebrow: 'Why we may use it',
    title: 'Our lawful bases, plainly.',
    body: (
      <>
        <ul>
          <li>
            <strong>To produce and honour an offer</strong> &mdash; steps taken
            at your request before entering a contract, and performance of that
            contract if you proceed.
          </li>
          <li>
            <strong>To meet our legal obligations</strong> &mdash;
            anti-money-laundering checks under the Money Laundering Regulations
            2017, supervised by HMRC, and record-keeping.
          </li>
          <li>
            <strong>Our legitimate interests</strong> &mdash; running and
            securing the service, preventing abuse of our forms, keeping records
            of what we offered and why, and knowing which of our adverts lead to
            enquiries. We do not think any of this overrides your rights; if you
            disagree, you can object (see below).
          </li>
          <li>
            <strong>Your consent</strong> &mdash; for analytics and advertising
            cookies, each asked separately. You can withdraw either at any time,
            as easily as you gave it (see Cookies).
          </li>
        </ul>
        <p>
          We do not use your data for automated decisions that produce legal
          effects about you. Software prepares the research; a person decides
          and signs every offer.
        </p>
        <p>
          <strong>
            We do not sell your data. The property and your situation are never
            used for advertising. Your name, email and phone are, only in the
            scrambled form described above, and only if you accepted advertising
            cookies.
          </strong>
        </p>
      </>
    ),
  },
  {
    id: 'texts',
    eyebrow: 'Calls, texts and emails',
    title: 'We call, text and email you about your enquiry, and nothing else.',
    body: (
      <>
        <p>
          If you give us a mobile number, we text you within minutes of your
          enquiry, between 8am and 9pm. Our text assistant may ask for the
          property&rsquo;s address and a good time to call. It is software, not
          a person, and it says so if you ask. If you do not reply, it sends one
          reminder at most; after that, any text comes from one of us. A person
          reads every conversation and calls you.
        </p>
        <p>
          We only call, text or email you about your enquiry. We never send
          marketing texts or emails, and we never give your number or email
          address to anyone to market to you.
        </p>
        <p>
          <strong>Reply STOP to any text and we stop texting you.</strong> That
          is final. You can also ask us by email.
        </p>
        <p>
          The texts, and what you text back, are kept with your enquiry. We rely
          on the same bases as above: steps you asked us to take before a
          possible sale, and our legitimate interest in getting back to you
          quickly.
        </p>
      </>
    ),
  },
  {
    id: 'sharing',
    eyebrow: 'Who else sees it',
    title: 'Our processors, and the people in your chain.',
    body: (
      <>
        <p>
          We use third parties to run the service. They act on our instructions
          under contracts that limit them to processing on our behalf, and may
          not use your data for their own purposes:
        </p>
        <ul>
          <li>Vercel — website and application hosting.</li>
          <li>Neon — the database your record is stored in.</li>
          <li>Resend — sending the emails we send you.</li>
          <li>
            Twilio — sending and receiving our texts, and passing calls to our
            text number on to our team.
          </li>
          <li>Clerk — sign-in for our internal team.</li>
          <li>
            Google — Google Analytics, only if you accept analytics cookies.
          </li>
          <li>WhatsApp (Meta) — only if you choose to contact us that way.</li>
          <li>
            OpenRouter — we pass submission details through OpenRouter to an AI
            model, to summarise them for our team and to write our text
            assistant&rsquo;s replies. OpenRouter sends each request to the
            provider of the model we choose for that task, for example
            Anthropic.
          </li>
          <li>
            Ordnance Survey and property-data providers — address lookup and
            valuation inputs.
          </li>
        </ul>
        <p>
          <strong>
            Advertising partners, only if you accept advertising cookies:
          </strong>{' '}
          Google (Google Ads) and Meta (Facebook and Instagram). These two are
          not just working for us. Each also uses what its cookies collect for
          its own advertising, under its own privacy policy (
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google
          </a>
          ,{' '}
          <a
            href="https://www.facebook.com/privacy/policy/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Meta
          </a>
          ). For collecting it on our site, we and each of them are jointly
          responsible; you can exercise your rights with us or with them.
        </p>
        <p>
          If your sale proceeds, we share what is necessary with solicitors,
          surveyors, and any agent already involved, and with authorities where
          the law requires it. Where a deal has a live timeline link,{' '}
          <strong>anyone holding that link</strong> can see the property address
          and the updates on it, with no login. Share it only with people you
          want to have it, and tell us if it needs revoking.
        </p>
        <p>
          Some providers process data outside the UK. Where they do, transfers
          rely on UK adequacy regulations or the International Data Transfer
          Agreement.
        </p>
        <p>
          We never sell your data. Apart from the scrambled matching above,
          which needs your consent, we never pass the details you give us to
          advertisers or marketing companies.
        </p>
      </>
    ),
  },
  {
    id: 'keeping',
    eyebrow: 'How long we keep it',
    title: 'As long as the law requires, then no longer.',
    body: (
      <>
        <ul>
          <li>
            <strong>Offer requests that do not proceed</strong> — kept while the
            offer is live, then retained for seven years to meet
            anti-money-laundering and tax record-keeping duties.
          </li>
          <li>
            <strong>Completed purchases</strong> — seven years from completion,
            for the same reasons.
          </li>
          <li>
            <strong>Agent portal accounts</strong> — until you ask us to close
            the account.
          </li>
          <li>
            <strong>Analytics data</strong> — Google Analytics deletes
            visit-level data after two months. We keep only the totals (for
            example, how many people visited a page in a month), which do not
            identify anyone.
          </li>
          <li>
            <strong>Advertising cookies</strong> — ours last up to 90 days. What
            Google and Meta keep on their side is governed by their own privacy
            policies.
          </li>
        </ul>
        <p>
          The seven-year floor is a legal obligation, so we cannot delete
          AML-relevant records on request before it expires. Beyond it nothing
          is kept indefinitely, and none of it feeds a marketing drip.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    eyebrow: 'Cookies',
    title: 'One functional cookie. The rest only if you say yes.',
    body: (
      <>
        <p>
          <strong>Always on, because the site needs it.</strong> For agents who
          sign in to the partner portal, one cookie keeps you signed in. We also
          remember your cookie choices in your browser&rsquo;s storage, so we
          don&rsquo;t ask on every page. Neither needs consent and neither is
          used to profile you.
        </p>
        <p>
          <strong>Also always on, because it stores nothing: PostHog.</strong>{' '}
          It counts page views and shows us at which step people leave the offer
          form. It runs without a cookie or any other storage on your device, so
          it forgets you when you close the page and cannot tell a returning
          visitor from a new one. We ask it not to record your IP address,
          nothing you type into a form is sent to it, and it never sees the
          private links we send you, such as your deal timeline or your offer.
          Because nothing is stored on your device, it is not something we ask
          consent for.
        </p>
        <p>
          <strong>Only if you accept analytics: Google Analytics.</strong> It
          helps us see which pages are useful and which aren&rsquo;t. It sets{' '}
          <span className="font-mono text-[14px]">_ga</span> and{' '}
          <span className="font-mono text-[14px]">_ga_&lt;id&gt;</span>, which
          last up to two years and let it tell a returning visitor from a new
          one. We have not switched on Google signals, so this is not linked to
          your Google account.
        </p>
        <p>
          <strong>Only if you accept advertising: Google Ads and Meta.</strong>{' '}
          They tell us which adverts lead to enquiries, so we stop paying for
          the ones that don&rsquo;t, and let us show our adverts again to people
          who have visited. Google sets{' '}
          <span className="font-mono text-[14px]">_gcl_au</span>; Meta sets{' '}
          <span className="font-mono text-[14px]">_fbp</span>, and{' '}
          <span className="font-mono text-[14px]">_fbc</span> if you arrived
          from one of its adverts. Each lasts up to 90 days. Both companies may
          also read their own cookies on their own sites.
        </p>
        <p>
          <strong>Google Tag Manager</strong> is how we switch these tools on.
          It sets no cookies of its own, loads only after you accept
          advertising, and runs only the tools named on this page.
        </p>
        <p>
          You choose each kind separately, and nothing is ticked for you. Until
          you say yes, the code for that kind is not loaded at all.
        </p>
        <p>
          Changed your mind? <CookieSettingsButton />. If you withdraw, we stop
          those tools straight away and delete their cookies from your browser.
          Scrambled details already sent with a form stay with Google or Meta
          under their own policies; ask us and we will tell you how to have them
          removed.
        </p>
      </>
    ),
  },
  {
    id: 'rights',
    eyebrow: 'Your rights',
    title: 'Access, correction, deletion, objection.',
    body: (
      <>
        <p>Under UK GDPR you can ask us to:</p>
        <ul>
          <li>give you a copy of the personal data we hold about you;</li>
          <li>correct it if it is wrong;</li>
          <li>
            delete it, where we are not required to keep it (see retention);
          </li>
          <li>restrict or object to how we use it;</li>
          <li>provide it in a portable format.</li>
        </ul>
        <p>
          Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we
          respond within one month. Exercising these rights is free and we will
          not treat you differently for doing so.
        </p>
        <p>
          If you are unhappy with how we have handled your data you can complain
          to the Information Commissioner&rsquo;s Office at{' '}
          <a
            href="https://ico.org.uk/make-a-complaint/"
            target="_blank"
            rel="noopener noreferrer"
          >
            ico.org.uk/make-a-complaint
          </a>
          , or call 0303 123 1113. It is free and you do not need a lawyer. We
          would rather you came to us first so we can put it right.
        </p>
      </>
    ),
  },
  {
    id: 'security',
    eyebrow: 'Security',
    title: 'How your data is protected.',
    body: (
      <>
        <p>
          Data is encrypted in transit and at rest by our hosting and database
          providers. Access to the internal dashboard is restricted to our team
          and protected by individual sign-in. Partner portal links are
          single-purpose and time-limited.
        </p>
        <p>
          No system is perfect. If we ever suffer a breach that is likely to
          risk your rights, we will tell the ICO within 72 hours and tell you
          without undue delay.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-screen bg-cream px-6 py-20 md:px-12 md:py-28">
        <div className="mx-auto max-w-3xl">
          <p className="font-serif text-[13px] text-leaf">Privacy notice</p>
          <h1
            className="mt-5 font-semibold font-serif text-forest leading-[1.02] tracking-[-0.025em]"
            style={{ fontSize: 'clamp(44px, 6vw, 72px)' }}
          >
            What we hold,
            <br />
            and for how long.
          </h1>
          <p className="mt-8 max-w-2xl text-[17px] text-stone-600 leading-relaxed">
            Selling a home means trusting a stranger with your details at a hard
            moment. So we ask for as little as an offer needs and keep it no
            longer than the law requires. This notice says exactly what that
            means, and how to make us prove it. It covers {brand.domain} and the
            emails we send you.
          </p>
          <p className="mt-4 font-mono text-[11px] text-stone-400">
            Last updated {LAST_UPDATED} · version {VERSION}
          </p>

          <div className="mt-16 space-y-16">
            {SECTIONS.map((s) => (
              <section key={s.id} id={s.id}>
                <p className="font-serif text-[13px] text-leaf">{s.eyebrow}</p>
                <h2 className="mt-3 font-semibold font-serif text-3xl leading-[1.15] tracking-[-0.02em] md:text-4xl">
                  {s.title}
                </h2>
                <div className="prose prose-slate mt-5 max-w-none text-[16px] text-stone-700 leading-relaxed [&_a]:text-leaf [&_a]:underline [&_li]:my-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5">
                  {s.body}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-20 border-hair border-t pt-8">
            <p className="text-[15px] text-stone-600 leading-relaxed">
              See also our{' '}
              <Link
                href="/legal/fca-disclosure"
                className="text-leaf underline"
              >
                regulatory status
              </Link>
              , which explains what we are and are not authorised to do. Nothing
              on this page constitutes legal advice.
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
