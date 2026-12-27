import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** What the top of app/styles.css promises about how the app looks. */

const APP = join(__dirname, '../app');

const files = readdirSync(APP, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))
  .map((f) => join(APP, f));

const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';

const NEVER: { what: string; find: RegExp }[] = [
  {
    what: 'a raw Tailwind colour, which has no dark twin',
    find: new RegExp(`\\b[a-z]+-(?:(?:${PALETTE})-\\d{2,3}|white|black)\\b`),
  },
  // One capital at the start of a sentence is what a sentence has.
  { what: 'all-capitals', find: /(?<!first-letter:)\buppercase\b/ },
  { what: 'slanted letters', find: /(?<!not-)\bitalic\b/ },
  { what: 'text under 13px', find: /\btext-\[(?:\d|1[0-2])(?:\.\d+)?px\]/ },
  {
    what: 'text sized in px, which ignores the size somebody has asked for',
    find: /\btext-\[\d+(?:\.\d+)?px\]/,
  },
  {
    // The confetti ends out of sight, and must stay there.
    what: 'a fade held at its end, which Chrome can lose and leave a blank',
    find: /animate-\[(?!confetti_)[^\]]*_(?:both|forwards)\b/,
  },
];

describe('the look of the app', () => {
  it.each(NEVER)('never uses $what', ({ find }) => {
    const found = files.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => ({ line, at: `${relative(APP, file)}:${i + 1}` }))
        .filter(({ line }) => find.test(line))
        .map(({ line, at }) => `${at}  ${line.trim().slice(0, 100)}`)
    );
    expect(found).toEqual([]);
  });

  it('never holds one of our own fades at its end', () => {
    const styles = readFileSync(join(APP, 'styles.css'), 'utf8');
    const ours = styles.match(/--animate-(?:rise|appear|late):.*/g) ?? [];
    expect(ours).toHaveLength(3);
    expect(ours.filter((line) => !line.endsWith(' backwards;'))).toEqual([]);
  });
});
