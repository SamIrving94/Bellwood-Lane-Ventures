import { cn } from '@repo/design-system/lib/utils';
import localFont from 'next/font/local';

// The public site's type (apps/web), in its own file for the same reason as
// app-fonts.ts: Next preloads every face declared in a file that a layout
// imports. `fonts.ts` declares seven families, and every page of the site
// fetched eleven files (about 370 KB) before its words settled, to draw with
// three. On a weak signal that is seconds. (27 Dec 2026.)
//
//   Libre Caslon Text  headings and the wordmark
//   Hanken Grotesk     everything a person reads (one variable file)
//   Courier Prime      the typed parts of a document; not preloaded
//
// The first two keep the names globals.css maps `font-serif` and `font-sans`
// to. The site's root points `font-mono` at Courier (apps/web/app/layout.tsx).

const hanken = localFont({
  variable: '--font-inter',
  display: 'swap',
  src: './fonts/hanken-400-latin.woff2',
  weight: '400 700',
});

const libreCaslon = localFont({
  variable: '--font-fraunces',
  display: 'swap',
  src: [
    { path: './fonts/libre-caslon-400-latin.woff2', weight: '400' },
    { path: './fonts/libre-caslon-700-latin.woff2', weight: '700' },
  ],
});

const courierPrime = localFont({
  variable: '--font-courier',
  display: 'swap',
  preload: false,
  src: [
    { path: './fonts/courier-prime-400-latin.woff2', weight: '400' },
    { path: './fonts/courier-prime-700-latin.woff2', weight: '700' },
  ],
});

export const publicFonts = cn(
  hanken.variable,
  libreCaslon.variable,
  courierPrime.variable,
  'touch-manipulation font-sans antialiased'
);
