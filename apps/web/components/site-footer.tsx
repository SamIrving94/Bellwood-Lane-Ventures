import { LogoLockup } from '@/components/brand';
import { CookieSettingsButton } from '@/components/cookie-consent';
import { hasConsentTags } from '@/lib/consent-tags';
import { SITE_MAP } from '@/lib/site-map';
import { brand } from '@repo/brand';
import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * The shared site footer. Every public page renders this one, so every page
 * (lib/site-map.ts), the privacy notice and the cookie choice are one click
 * from anywhere.
 *
 * "Cookie settings" only appears when a tracking tag is configured: with
 * none there is no banner to reopen, and a dead button is worse than none.
 */
const ITEM =
  'inline-flex min-h-10 items-center text-left text-[1rem] text-forest underline-offset-4 hover:text-leaf hover:underline';

export function SiteFooter({
  disclaimer,
}: {
  /** Override the standard legal line where a page needs more (e.g. debt). */
  readonly disclaimer?: ReactNode;
}) {
  return (
    <footer className="border-hair border-t bg-cream" data-form-bar-off>
      <div className="rail pt-12 pb-10 md:pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 md:grid-cols-3 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="col-span-2 md:col-span-3 lg:col-span-1">
            <LogoLockup href="/sell" />
            <p className="t-body mt-2 max-w-[26ch]">
              We buy homes in the UK, straight from the people who own them.
            </p>
            <p className="mt-4">
              <a
                className="link inline-block py-2 text-[1.0625rem] [overflow-wrap:anywhere]"
                href={`mailto:${brand.email}`}
              >
                {brand.email}
              </a>
            </p>
          </div>

          {SITE_MAP.map((group) => (
            <nav aria-label={group.title} key={group.title}>
              <p className="font-semibold text-[1rem] text-forest">
                {group.title}
              </p>
              <ul className="mt-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link className={ITEM} href={link.href}>
                      {link.label}
                    </Link>
                  </li>
                ))}
                {group.title === 'Legal' && hasConsentTags() && (
                  <li>
                    <CookieSettingsButton
                      className={ITEM}
                      label="Cookie settings"
                    />
                  </li>
                )}
              </ul>
            </nav>
          ))}
        </div>

        <div className="t-small mt-12 space-y-3 border-hair border-t pt-6">
          <p>Property Redress Scheme (PRS) &middot; HMRC AML supervised</p>
          <p className="max-w-[60ch]">
            {disclaimer ??
              'Kept is a UK cash property buyer, not an FCA-authorised firm. We do not provide financial or legal advice. Seek independent legal advice before accepting any offer. An offer can change for three reasons only: a serious defect the survey finds, a problem with the title, or information that turns out to be wrong.'}
          </p>
          <p>© {new Date().getFullYear()} Kept.</p>
        </div>
      </div>
    </footer>
  );
}
