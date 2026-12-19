import type { Metadata } from 'next';
import { InternalSwitch } from './internal-switch';

export const metadata: Metadata = {
  title: 'Don’t count this browser · Kept',
  robots: { index: false, follow: false },
};

/**
 * For the Kept team only, and linked from nowhere on the site: the switch
 * that stops a browser's visits and test enquiries counting as customers
 * (packages/analytics/posthog/internal.ts). Left out of lib/site-map.ts on
 * purpose, and it sends PostHog no page view (noPostHogPageView in
 * components/cookie-consent.tsx).
 */
export default function InternalPage() {
  return (
    <main className="mx-auto max-w-xl px-6 py-20">
      <p className="mb-3 text-leaf text-xs uppercase tracking-widest">
        For the Kept team
      </p>
      <h1 className="font-semibold font-serif text-4xl text-forest leading-tight">
        Don’t count this browser
      </h1>
      <p className="mt-6 text-lg text-stone-600">
        Our own visits and test enquiries should not look like customers in our
        numbers. Switch this on once in every browser you use, on each phone and
        computer.
      </p>

      <InternalSwitch />

      <ul className="mt-10 list-disc space-y-2 pl-5 text-[15px] text-stone-600">
        <li>
          It is saved in this browser only. Clearing your browsing data starts
          it fresh, and a private window can’t keep it.
        </li>
        <li>
          PostHog still receives your visits, marked as ours. Its standard
          filter leaves them out; turn the filter off to see your own tests.
        </li>
        <li>
          Forms you send from this browser are not reported to Google or Meta as
          leads.
        </li>
      </ul>
    </main>
  );
}
