import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ALL_EXTRA,
  ALL_GUIDES,
  CHANGELOG,
  byMonth,
  missingGuides,
} from '../lib/changelog';
import { SIDEBAR_TITLES, entryProblems } from '../lib/changelog/validate';
import { WHATS_NEW } from '../lib/whats-new';

const here = dirname(fileURLToPath(import.meta.url));

describe('changelog', () => {
  it('every What’s New entry has a guide (write one in lib/changelog/guides-YYYY-MM.ts)', () => {
    expect(missingGuides()).toEqual([]);
  });

  it('every guide belongs to a What’s New entry (no orphans or typos in ids)', () => {
    const ids = new Set(WHATS_NEW.map((e) => e.id));
    expect(Object.keys(ALL_GUIDES).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('ids are unique across What’s New and the extra entries', () => {
    const ids = CHANGELOG.map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('every entry meets the rules', () => {
    const problems = CHANGELOG.flatMap((e) =>
      entryProblems(e).map((p) => `${e.id}: ${p}`)
    );
    expect(problems).toEqual([]);
  });

  it('extra entries sit in the file for their month', () => {
    // Each month file is named for the month it covers.
    // (What's New ids are popup keys and keep whatever date they were born
    // with; one shipped a fortnight after its id says. Extra entries are
    // new, so they must agree.)
    for (const e of ALL_EXTRA) {
      expect(e.date >= '2026-06-01').toBe(true);
      expect(e.id.startsWith(e.date), `${e.id} must start with ${e.date}`).toBe(
        true
      );
    }
  });

  it('is newest first and groups by month in order', () => {
    const dates = CHANGELOG.map((e) => e.date);
    expect(dates).toEqual([...dates].sort((a, b) => b.localeCompare(a)));
    const months = byMonth(CHANGELOG).map((g) => g.month);
    expect(new Set(months).size).toBe(months.length);
  });

  it('the sidebar names in the guides are the real sidebar items', () => {
    const sidebar = readFileSync(
      resolve(here, '../app/(authenticated)/components/sidebar.tsx'),
      'utf8'
    );
    for (const title of SIDEBAR_TITLES) {
      expect(sidebar, `sidebar has no item "${title}"`).toMatch(
        new RegExp(`title:\\s*'${title}'`)
      );
    }
  });
});
