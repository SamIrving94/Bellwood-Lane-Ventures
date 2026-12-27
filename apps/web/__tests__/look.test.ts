// @vitest-environment node
/**
 * The seller's pages keep one look and one voice (apps/web/DESIGN.md § The
 * parts). Reads the source, so it is quick and names the file.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('..', import.meta.url).pathname;

/** What a seller can reach. The agent, investor and print pages are not. */
const SELLER_PAGES = [
  'app/sell',
  'app/probate',
  'app/chain-break',
  'app/separation',
  'app/relocation',
  'app/problem-property',
  'app/your-situation',
  'app/inherited',
  'app/about',
  'app/guides',
  'app/legal',
  'app/track',
  'app/why-we-wont-buy-any-home',
  'app/instant-offer/team',
  'app/error.tsx',
  'app/global-error.tsx',
  'app/not-found.tsx',
  'components/form',
  'components/book-call-link.tsx',
  'components/contact-consent.tsx',
  'components/example-timeline.tsx',
  'components/holiday-banner.tsx',
  'components/page-parts.tsx',
  'components/site-footer.tsx',
  'components/site-header.tsx',
  'components/site-menu.tsx',
  'components/situation-landing.tsx',
  'components/sorry-page.tsx',
  'components/written-page.tsx',
  'lib/situation-content.ts',
  'lib/seller-form.ts',
];

const filesIn = (path: string): string[] =>
  statSync(path).isDirectory()
    ? readdirSync(path).flatMap((f) => filesIn(join(path, f)))
    : [path];

const files = SELLER_PAGES.flatMap((p) => filesIn(join(ROOT, p))).filter(
  (f) => /\.tsx?$/.test(f) && !f.includes('/guides/preview/')
);

/** Without comments: those are ours to write how we like. */
const code = (file: string) =>
  readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

const offenders = (pattern: RegExp) =>
  files.flatMap((f) => {
    const hit = code(f).match(pattern);
    return hit ? [`${f.replace(ROOT, '')}: ${hit[0]}`] : [];
  });

describe('the seller pages', () => {
  it('have no long dashes', () => {
    expect(offenders(/—|&mdash;/)).toEqual([]);
  });

  it('have no small print under 14px', () => {
    expect(
      offenders(
        /text-xs|text-\[(?:\d|1[0-3])(?:\.\d+)?px\]|text-\[0\.[0-7]\d*rem\]/
      )
    ).toEqual([]);
  });

  it('use our own colours', () => {
    expect(
      offenders(
        /\b(?:bg|text|border|ring)-(?:stone|slate|gray|zinc|emerald|green|blue|amber|rose|red)-\d/
      )
    ).toEqual([]);
  });

  it('have no words in capitals or slanted letters', () => {
    expect(offenders(/["'\s](?:uppercase|italic)["'\s]/)).toEqual([]);
  });

  it('never promise what we cannot', () => {
    expect(
      offenders(
        /legally binding|complete in days|zero fall-through|same (?:working )?day|ICO[- ]registered/i
      )
    ).toEqual([]);
  });
});
