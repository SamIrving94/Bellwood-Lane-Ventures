import { sansDocFont, serifDocFont } from '@repo/design-system/lib/fonts';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  // The section default, seen only where a page sets no title of its own: the
  // offer certificate (offer/[id]) and the 404s of the pages here that are
  // switched off. So it is /sell's own title (/instant-offer redirects there).
  // Never "indicative" here: we do not issue indicative offers.
  title: 'Sell your home for cash · Kept',
  description:
    'A cash offer that reflects the speed and certainty of the transaction, confirmed in writing after viewing. Completion in weeks not months. No fees.',
  openGraph: {
    title: 'Sell your home. On your timeline. No surprises. · Kept',
    description:
      'A cash offer, confirmed in writing after viewing. The price we confirm is the price we complete at.',
    type: 'website',
  },
};

export default function InstantOfferLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div
      className={`${serifDocFont.variable} ${sansDocFont.variable} min-h-screen bg-cream font-sans text-forest antialiased`}
    >
      {children}
    </div>
  );
}
