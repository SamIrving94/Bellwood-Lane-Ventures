import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { SELLER_SITUATIONS } from '@/lib/site-map';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found · Kept' };

/**
 * Any address we do not have. Until 27 Dec 2026 a mistyped address showed the
 * home page and told Google it was a real one; a dead private link showed
 * Next's own black and white 404. People get here from links in our own
 * emails, so it says that a link can run out and who to ask.
 */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="rail pt-12 pb-20 md:pt-20 md:pb-28" id="main">
        <h1 className="t-display max-w-[16ch]">
          We can&rsquo;t find that page.
        </h1>
        <p className="t-lead mt-5 max-w-[48ch]">
          The address may have a letter missing, or the page has moved. If you
          followed a link we sent you, reply to that message and a person will
          send you a new one.
        </p>
        <h2 className="t-sub mt-12">Were you looking for one of these?</h2>
        <ul className="mt-4 grid max-w-3xl border-hair border-t sm:grid-cols-2 sm:gap-x-12">
          {[
            { href: '/sell', label: 'Sell your home' },
            ...SELLER_SITUATIONS,
            { href: '/guides', label: 'Guides' },
          ].map((link) => (
            <li className="border-hair border-b" key={link.href}>
              <Link
                className="flex min-h-13 items-center py-2 text-[1.0625rem] text-leaf hover:text-leaf-dark"
                href={link.href}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
