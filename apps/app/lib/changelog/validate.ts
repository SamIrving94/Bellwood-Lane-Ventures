/**
 * The rules every changelog entry must meet. Pure, so the test runs it over
 * every entry and prints each problem with the entry id.
 */

import {
  CHANGE_AREAS,
  type ChangeGuide,
  type ChangelogEntry,
  type GuideStep,
} from './types';

/**
 * The dashboard sidebar's item titles. A test checks each one is really in
 * components/sidebar.tsx, so a renamed menu item fails here, not on screen.
 */
export const SIDEBAR_TITLES = [
  'Today',
  'Pipeline',
  'Inbox',
  'Scout',
  'Auctions',
  'Deep appraisals',
  'Batch',
  'Email log',
  'Field network',
  'Book',
  'Investors',
  'Research',
  'Marketing',
  'Enquiry log',
  'Marketing report',
  'Outreach',
  'Keyhole',
  'Documents',
  'Valuation method',
  'AVM accuracy',
  'Launch',
  'Strategy',
  'Guide',
  'Changelog',
  'Settings',
  'LLM usage',
] as const;

const ID = /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_STEPS = 6;
const MAX_ELEMENTS = 8;

const stepProblems = (step: GuideStep, n: number): string[] => {
  const at = `step ${n + 1}`;
  const problems: string[] = [];
  if (!step.title.trim()) {
    problems.push(`${at}: no title`);
  }
  if (!step.result.trim()) {
    problems.push(`${at}: no result`);
  }
  if (!step.path.trim()) {
    problems.push(`${at}: no path`);
  }
  if (step.surface === 'dashboard' && !step.path.startsWith('/')) {
    problems.push(`${at}: a dashboard path starts with "/"`);
  }
  if (
    step.nav !== undefined &&
    !(SIDEBAR_TITLES as readonly string[]).includes(step.nav)
  ) {
    problems.push(`${at}: nav "${step.nav}" is not a sidebar item`);
  }
  if (step.nav !== undefined && step.surface !== 'dashboard') {
    problems.push(`${at}: nav is for dashboard steps only`);
  }
  if (step.screen.length === 0 || step.screen.length > MAX_ELEMENTS) {
    problems.push(`${at}: needs 1 to ${MAX_ELEMENTS} screen elements`);
  }
  const targets = step.screen.filter((el) => el.target);
  if (targets.length > 1) {
    problems.push(`${at}: more than one target`);
  }
  if (step.action !== 'look' && targets.length !== 1) {
    problems.push(`${at}: "${step.action}" needs exactly one target`);
  }
  const target = targets[0];
  if (step.action === 'type' && !(target?.kind === 'input' && target.value)) {
    problems.push(`${at}: "type" needs an input target with a value`);
  }
  for (const el of step.screen) {
    if (el.kind === 'tabs' && el.items.length === 0) {
      problems.push(`${at}: tabs with no items`);
    }
    if (el.kind === 'row' && el.cells.length === 0) {
      problems.push(`${at}: row with no cells`);
    }
  }
  return problems;
};

export const guideProblems = (guide: ChangeGuide): string[] => {
  const problems: string[] = [];
  if (!(CHANGE_AREAS as readonly string[]).includes(guide.area)) {
    problems.push(`unknown area "${guide.area}"`);
  }
  if (guide.value.trim().length < 20) {
    problems.push('value is missing or too short');
  }
  if (!guide.who.trim()) {
    problems.push('no "who"');
  }
  if (guide.steps.length === 0 || guide.steps.length > MAX_STEPS) {
    problems.push(`needs 1 to ${MAX_STEPS} steps`);
  }
  guide.steps.forEach((s, i) => {
    problems.push(...stepProblems(s, i));
  });
  return problems;
};

export const entryProblems = (entry: ChangelogEntry): string[] => {
  const problems: string[] = [];
  if (!ID.test(entry.id)) {
    problems.push('id must look like 2026-12-13-some-slug');
  }
  if (!DATE.test(entry.date)) {
    problems.push('date must be YYYY-MM-DD');
  }
  if (!entry.title.trim()) {
    problems.push('no title');
  }
  if (entry.bullets.length === 0) {
    problems.push('no bullets');
  }
  if (entry.cta && !entry.cta.href.startsWith('/')) {
    problems.push('cta href must start with "/"');
  }
  problems.push(...guideProblems(entry));
  return problems;
};
