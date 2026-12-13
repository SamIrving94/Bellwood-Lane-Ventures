/**
 * The changelog: every change we ship, with how to use it, why it matters,
 * and an animated walk-through of the screens involved.
 *
 * WHERE ENTRIES LIVE
 * - The headline of a change is its What's New entry (lib/whats-new.ts):
 *   title, intro, bullets, link. That file still drives the login popup.
 * - The guide for it lives in lib/changelog/guides-YYYY-MM.ts, keyed by the
 *   same id. A test fails when a What's New entry has no guide, so a new
 *   change cannot ship without one.
 * - Changes that never had a popup (older ones, website and plugin changes,
 *   fixes) are whole entries in the same month file (`EXTRA_…`).
 *
 * THE ANIMATION IS DATA, NOT VIDEO. Each step describes one screen as a
 * short list of real design-system parts (buttons, inputs, rows, badges).
 * The player draws them, moves a pointer to the one marked `target`, clicks
 * or types, then shows the result. A video goes stale the day a screen
 * changes; a few lines of data are fixed in the same commit.
 *
 * Copy rules, as for What's New (one founder is dyslexic): short sentences,
 * **bold** keywords, plain words, say what they can DO.
 */

import type { WhatsNewEntry } from '../whats-new';

/** Where a change shows up. Used to filter the changelog. */
export const CHANGE_AREAS = [
  'Pipeline',
  'Scout',
  'Auctions',
  'Valuation',
  'Email & calendar',
  'Marketing',
  'Website',
  'AI assistants',
  'Settings & access',
  'Behind the scenes',
] as const;

export type ChangeArea = (typeof CHANGE_AREAS)[number];

/** Which window the step happens in. Sets the frame's address bar. */
export type GuideSurface =
  | 'dashboard'
  | 'website'
  | 'assistant'
  | 'gmail'
  | 'calendar'
  | 'phone';

/**
 * One part of a mocked screen. Labels must match the real screen's words
 * (grep the page before writing them), so the walk-through looks like the
 * thing Ant will click.
 *
 * Mark at most one element per step with `target: true`: that is where the
 * pointer goes.
 */
export type MockElement =
  | { kind: 'heading'; text: string; target?: boolean }
  | { kind: 'text'; text: string; target?: boolean }
  | {
      kind: 'button';
      label: string;
      variant?: 'primary' | 'outline' | 'danger';
      target?: boolean;
    }
  | {
      kind: 'input';
      label: string;
      /** Typed in letter by letter when this is the target. */
      value?: string;
      placeholder?: string;
      target?: boolean;
    }
  | { kind: 'tabs'; items: string[]; active?: number; target?: boolean }
  | {
      kind: 'row';
      cells: string[];
      badge?: string;
      tone?: BadgeTone;
      target?: boolean;
    }
  | { kind: 'badge'; label: string; tone?: BadgeTone; target?: boolean }
  | { kind: 'card'; title: string; text?: string; target?: boolean }
  | { kind: 'checkbox'; label: string; checked?: boolean; target?: boolean }
  | { kind: 'stat'; label: string; value: string; target?: boolean };

export type BadgeTone = 'green' | 'amber' | 'red' | 'grey' | 'blue';

export type GuideStep = {
  /** What to do, as an instruction. "Open **Auctions**". */
  title: string;
  surface: GuideSurface;
  /**
   * The sidebar item this happens under, exactly as the sidebar names it
   * (dashboard only). The player highlights it.
   */
  nav?: string;
  /** The address shown in the frame, e.g. "/auctions" or "wearekept.co.uk/sell". */
  path: string;
  /** What the pointer does to the target. 'look' means no click. */
  action: 'click' | 'type' | 'look';
  screen: MockElement[];
  /** What happens next, or what to notice. One or two short sentences. */
  result: string;
};

export type ChangeGuide = {
  area: ChangeArea;
  /**
   * Why it matters, in money, time or risk. One to three short sentences.
   * "Saves an hour a week" beats "improves efficiency".
   */
  value: string;
  /** Who uses it day to day. */
  who: string;
  /** Two to six steps. Behind-the-scenes changes show where to notice them. */
  steps: GuideStep[];
  /** The pull requests that shipped it, for anyone who wants the detail. */
  prs?: number[];
};

/** A change as the changelog shows it: headline plus guide. */
export type ChangelogEntry = WhatsNewEntry & ChangeGuide;
