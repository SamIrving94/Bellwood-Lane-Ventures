import {
  CookieConsent,
  isPrivatePath,
  noPostHogPageView,
} from '@/components/cookie-consent';
import { HolidayBanner } from '@/components/holiday-banner';
import { LeadSourceCapture } from '@/components/lead-source-capture';
import { consentTags, hasConsentTags } from '@/lib/consent-tags';
import { isHolidayNoticeOn } from '@/lib/holiday';
import { PostHogProvider } from '@repo/analytics/posthog/client';
import { PostHogPageView } from '@repo/analytics/posthog/pageview';
import { brand } from '@repo/brand';
import { publicFonts } from '@repo/design-system/lib/public-fonts';
import { cn } from '@repo/design-system/lib/utils';
import type { Metadata, Viewport } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { Suspense } from 'react';
import './styles.css';

// `font-mono` is Courier here: the only thing the site sets in it is the typed
// part of a document (a reference, a date). The other two faces come ready
// mapped from public-fonts.ts.
const publicType = {
  '--font-geist-mono': 'var(--font-courier)',
} as CSSProperties;

export const metadata: Metadata = {
  // Makes the picture in a shared link a full address (opengraph-image.tsx).
  metadataBase: new URL(brand.url),
  openGraph: { siteName: brand.name, locale: 'en_GB', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  // One look, light, on purpose: it reads as paper. Saying so stops a phone
  // in dark mode from drawing white boxes and buttons in its own dark colours.
  colorScheme: 'only light',
  themeColor: '#f7f3ea',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={cn(publicFonts, 'motion-safe:scroll-smooth')}
      style={publicType}
      suppressHydrationWarning
    >
      <body>
        <a className="skip-link" href="#main">
          Skip to the page
        </a>
        {/* PostHog runs in the "always on" tier of the privacy notice because
            it stores nothing on the device: memory-only id, no cookie, IP not
            recorded, no autocapture. It is deliberately NOT behind the cookie
            banner — the banner gates tools that set cookies. The same private
            URL list that mutes Google (PRIVATE_PATHS in cookie-consent.tsx)
            redacts token-bearing URLs before PostHog sees them, and no page
            view is sent from those pages at all. Change one, change the other.
            /journey/* is the hidden stand-in frame for the ad tags, not a
            page anyone sees, so it sends no page view either. */}
        <PostHogProvider cookieless privatePath={isPrivatePath}>
          <Suspense fallback={null}>
            <PostHogPageView exclude={noPostHogPageView} />
          </Suspense>
          {/* Christmas-break notice; switches itself off when we are back
              (lib/holiday.ts). */}
          {isHolidayNoticeOn() && <HolidayBanner />}
          {children}
        </PostHogProvider>
        {/* Notes which advert, search or site began this visit, in memory
            only, so a form sent later can say so. See lib/lead-source.ts. */}
        <LeadSourceCapture />
        {/* Tags load only after a visitor accepts — see cookie-consent.tsx. */}
        {hasConsentTags() && <CookieConsent {...consentTags()} />}
      </body>
    </html>
  );
}
