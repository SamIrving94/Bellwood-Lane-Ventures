import { cn } from '@repo/design-system/lib/utils';
import localFont from 'next/font/local';

// The dashboard's type (apps/app), in its own file on purpose.
//
// It is the PUBLIC SITE's pair, so the app looks like Kept and not like a
// template (Dec 2026; before that it was Inter + Fraunces):
//   Hanken Grotesk    — everything a person reads
//   Libre Caslon Text — the page title and the wordmark, nothing longer
//
// Next preloads every face declared in a file that a layout imports.
// `fonts.ts` declares seven, about 300 KB, and the dashboard drew with two of
// them. On a phone with a weak signal that is seconds. This file declares only
// what the dashboard draws: about 60 KB.
//
// The Hanken file is a variable font, so one file covers every weight. The
// variables keep the names that globals.css maps `font-sans` / `font-serif`
// to, as apps/web does.

const hanken = localFont({
  variable: '--font-inter',
  display: 'swap',
  src: './fonts/hanken-400-latin.woff2',
  weight: '400 700',
});

const libreCaslon = localFont({
  variable: '--font-fraunces',
  display: 'swap',
  src: './fonts/libre-caslon-400-latin.woff2',
  weight: '400',
});

export const appFonts = cn(
  hanken.variable,
  libreCaslon.variable,
  'touch-manipulation font-sans antialiased'
);
