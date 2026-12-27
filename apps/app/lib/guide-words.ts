import type { GuideStatus } from '@repo/database/generated/client';
import { ukOn } from './uk-time';

/** How a guide stands, and what was found when it was checked, in words. */

type When = {
  status: GuideStatus;
  createdAt: Date;
  publishedAt: Date | null;
};

export function guideStands(g: When, now: Date = new Date()): string {
  switch (g.status) {
    case 'published':
      return g.publishedAt
        ? `Put on the website ${ukOn(g.publishedAt, now)}`
        : 'On the website';
    case 'approved':
      return 'Ready, but not on the website';
    case 'archived':
      return `Put away. Written ${ukOn(g.createdAt, now)}`;
    default:
      return `Written ${ukOn(g.createdAt, now)}`;
  }
}

/** What the check says about the whole of it. */
export const CHECKED: Record<string, { say: string; look: boolean }> = {
  publish_ready: { say: 'Checked, and ready to publish.', look: false },
  edit_required: {
    say: 'Checked: change these before you publish.',
    look: true,
  },
  do_not_publish: {
    say: 'Checked: do not publish this as it is.',
    look: true,
  },
};

const RULES: Record<string, string> = {
  CPR: 'Being fair to sellers',
  NTSELAT: 'Property advert rules',
  ICO: 'Privacy rules',
  PECR: 'Email and text rules',
  ASA: 'Advertising rules',
  Anonymisation: 'Hiding who it is about',
  Voice: 'How we write',
};

const HOW_BAD: Record<string, string> = {
  blocker: 'Must change',
  high: 'Should change',
  medium: 'Worth changing',
  low: 'Small thing',
};

export const issueWords = (severity?: string, rule?: string): string =>
  [
    HOW_BAD[severity ?? ''] ?? 'To look at',
    RULES[rule ?? ''] ?? rule?.replace(/_/g, ' '),
  ]
    .filter(Boolean)
    .join('. ');

export const mustChange = (severity?: string): boolean =>
  severity === 'blocker' || severity === 'high';
