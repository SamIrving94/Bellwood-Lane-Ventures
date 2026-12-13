/**
 * The changelog, assembled: every What's New entry joined to its guide,
 * plus the changes that never had a popup. Newest first.
 *
 * To add a change: see types.ts, "WHERE ENTRIES LIVE".
 */

import { WHATS_NEW } from '../whats-new';
import * as m06 from './guides-2026-06';
import * as m07 from './guides-2026-07';
import * as m08 from './guides-2026-08';
import * as m09 from './guides-2026-09';
import * as m10 from './guides-2026-10';
import * as m11 from './guides-2026-11';
import * as m12 from './guides-2026-12';
import type { ChangeGuide, ChangelogEntry } from './types';

export { CHANGE_AREAS } from './types';
export type { ChangeArea, ChangelogEntry } from './types';

const MONTHS = [m12, m11, m10, m09, m08, m07, m06];

/** Every guide, keyed by What's New id. */
export const ALL_GUIDES: Record<string, ChangeGuide> = Object.assign(
  {},
  ...MONTHS.map((m) => m.GUIDES)
);

/** Every change that has no What's New entry. */
export const ALL_EXTRA: ChangelogEntry[] = MONTHS.flatMap((m) => m.EXTRA);

/** What's New ids that have no guide yet. The test keeps this empty. */
export const missingGuides = (): string[] =>
  WHATS_NEW.filter((e) => !ALL_GUIDES[e.id]).map((e) => e.id);

/**
 * Shown for an entry whose guide is missing, so a deploy that slipped past
 * the test still renders a page instead of failing.
 */
const NO_GUIDE: ChangeGuide = {
  area: 'Behind the scenes',
  value: 'The guide for this change has not been written yet.',
  who: 'Founders',
  steps: [],
};

/** Newest first; same day keeps the order the files give. */
export const CHANGELOG: ChangelogEntry[] = [
  ...WHATS_NEW.map((e) => ({ ...e, ...(ALL_GUIDES[e.id] ?? NO_GUIDE) })),
  ...ALL_EXTRA,
]
  .map((entry, index) => ({ entry, index }))
  .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || a.index - b.index)
  .map(({ entry }) => entry);

export const getChange = (id: string): ChangelogEntry | undefined =>
  CHANGELOG.find((e) => e.id === id);

/** "2026-12" → "December 2026". */
export const monthLabel = (isoMonth: string): string => {
  const [y, m] = isoMonth.split('-').map(Number);
  return new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, 1)).toLocaleDateString(
    'en-GB',
    { month: 'long', year: 'numeric', timeZone: 'UTC' }
  );
};

/** Group newest-first entries by month, keeping order. */
export const byMonth = (
  entries: ChangelogEntry[]
): { month: string; entries: ChangelogEntry[] }[] => {
  const groups: { month: string; entries: ChangelogEntry[] }[] = [];
  for (const e of entries) {
    const month = e.date.slice(0, 7);
    const last = groups.at(-1);
    if (last?.month === month) {
      last.entries.push(e);
    } else {
      groups.push({ month, entries: [e] });
    }
  }
  return groups;
};
