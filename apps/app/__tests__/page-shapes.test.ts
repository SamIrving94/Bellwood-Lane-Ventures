import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MAIN_NAV,
  NAV_GROUPS,
} from '../app/(authenticated)/components/shell/nav';
import {
  PAGES,
  looksOf,
} from '../app/(authenticated)/components/shell/page-shapes';
import { SETTINGS } from '../app/(authenticated)/settings/pages';

/**
 * The picture that stands in for a page has to have the page's own name, first
 * words and width, or everything jumps when the page lands. The table is
 * written by hand, so this reads the pages and compares.
 */

const ROOT = join(__dirname, '../app/(authenticated)');
/** Its heading is written somewhere else than in its page.tsx. */
const ELSEWHERE: Record<string, string> = {
  '/inbox': 'inbox/conversations.tsx',
  '/marketing': 'marketing/frame.tsx',
  '/marketing/guides': 'marketing/frame.tsx',
  '/marketing/done': 'marketing/frame.tsx',
};
/** The only page with a frame of its own. */
const OWN_FRAME = new Set(['/catch-up']);

const paths = [
  ...new Set([
    ...Object.keys(PAGES),
    ...[...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)]
      .filter((i) => !i.external && i.url !== '/')
      .map((i) => i.url),
    ...SETTINGS.flatMap((g) => g.pages.map((p) => p.url)),
  ]),
].filter((p) => p !== '/reports/marketing' && !OWN_FRAME.has(p));

/** The last `<Page …>` in the file: an earlier one is the page when empty. */
function drawn(path: string) {
  const file = join(ROOT, ELSEWHERE[path] ?? `${path.slice(1)}/page.tsx`);
  expect(existsSync(file), file).toBe(true);
  const [tag] =
    readFileSync(file, 'utf8')
      .match(/<Page\b[\s\S]*?\n\s*>\n/g)
      ?.slice(-1) ?? [];
  expect(tag, `${file} has no <Page>`).toBeTruthy();
  const width = /\bwidth=(?:"(\w+)"|\{open \? '(\w+)')/.exec(tag ?? '');
  return {
    title: /\btitle="([^"]+)"/.exec(tag ?? '')?.[1],
    // Words that change with what is on the page can only be waited for.
    intro: /\bintro="([^"]+)"/.exec(tag ?? '')?.[1] ?? 'its own',
    width: width?.[1] ?? width?.[2] ?? 'normal',
    back: /\bback=/.test(tag ?? ''),
  };
}

describe('the picture of a page on its way', () => {
  it.each(paths)('%s has the page’s own name, words and width', (path) => {
    const looks = looksOf(path);
    expect({
      title: looks.title,
      intro: typeof looks.intro === 'string' ? looks.intro : 'its own',
      width: looks.width,
      back: Boolean(looks.back),
    }).toEqual(drawn(path));
  });

  it('goes back to the list from something inside it', () => {
    expect(looksOf('/quotes/abc')).toMatchObject({
      title: null,
      back: { title: 'Enquiry log', url: '/quotes' },
    });
    expect(looksOf('/documents/abc').width).toBe('text');
    expect(looksOf('/deals/abc/pack')).toMatchObject({
      title: 'Investor pack',
      back: { title: 'Details', url: '/deals/abc' },
    });
  });
});
