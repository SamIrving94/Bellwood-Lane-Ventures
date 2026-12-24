import type { ActionPriority, ActionType, AgentName } from '@repo/database';

/**
 * Sorts the open to-do items on Today into a few plain groups, so the page
 * is a short list of headings, not one long scroll (founder, 24 Dec 2026).
 * Display only: it never changes, hides or closes an item.
 */

export type TodayAction = {
  type: ActionType;
  priority: ActionPriority;
  agent: AgentName;
  createdAt: Date;
  metadata: unknown;
};

/**
 * Left off Today. "Stuck in a stage" warnings are about sellers who are
 * already in "Do now", or who have a next step booked and so are not stuck.
 * Showing them again made one seller two jobs (founder, 24 Dec 2026). They
 * stay in the Action Centre.
 */
export const NOT_ON_TODAY: ActionType[] = ['sla_breach'];

export const TODAY_GROUPS = [
  { key: 'sellers', label: 'Messages, calls and offers' },
  { key: 'leads', label: 'New leads to check' },
  { key: 'marketing', label: 'Marketing to approve' },
  { key: 'app', label: 'App updates' },
] as const;

export type TodayGroupKey = (typeof TODAY_GROUPS)[number]['key'];

/** Every action type but `general`, which many jobs share. */
const BY_TYPE: Record<
  Exclude<ActionType, 'general' | 'sla_breach'>,
  TodayGroupKey
> = {
  approve_offer: 'sellers',
  ceo_escalation: 'sellers',
  legal_flag: 'sellers',
  review_viewing_report: 'sellers',
  investor_interest: 'sellers',
  review_leads: 'leads',
  review_appraisal: 'leads',
  chain_break_alert: 'leads',
  golden_window: 'leads',
  approve_outreach_draft: 'marketing',
  approve_blog_draft: 'marketing',
  approve_ig_post: 'marketing',
  approve_linkedin_post: 'marketing',
  approve_case_study: 'marketing',
  approve_solicitor_outreach: 'marketing',
  approve_paid_ad_copy: 'marketing',
  review_campaign: 'marketing',
  dispatch_campaign: 'marketing',
};

function sourceType(metadata: unknown): string {
  if (!metadata || typeof metadata !== 'object') {
    return '';
  }
  const s = (metadata as { sourceType?: unknown }).sourceType;
  return typeof s === 'string' ? s : '';
}

export function todayGroup(
  a: Pick<TodayAction, 'type' | 'agent' | 'metadata'>
): TodayGroupKey {
  if (a.type !== 'general' && a.type !== 'sla_breach') {
    // An action type this build does not know yet still shows somewhere.
    return BY_TYPE[a.type] ?? 'app';
  }
  // Emails are raised by "system" like the warnings are, but they are from
  // or to a person, so they must not sit among the app notices.
  if (sourceType(a.metadata).includes('email') || a.agent === 'liaison') {
    return 'sellers';
  }
  if (a.agent === 'marketer') {
    return 'marketing';
  }
  if (a.agent === 'scout') {
    return 'leads';
  }
  return 'app';
}

const PRIORITY: Record<ActionPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

/** Groups with something in them, in a fixed order, most urgent item first. */
export function groupTodayActions<T extends TodayAction>(actions: T[]) {
  return TODAY_GROUPS.map((g) => {
    const items = actions
      .filter((a) => todayGroup(a) === g.key)
      .sort(
        (a, b) =>
          PRIORITY[a.priority] - PRIORITY[b.priority] ||
          b.createdAt.getTime() - a.createdAt.getTime()
      );
    return {
      ...g,
      items,
      urgent: items.filter((a) => a.priority === 'critical').length,
    };
  }).filter((g) => g.items.length > 0);
}

/** The line under "Good morning." */
export function todaySummary(sellers: number, items: number): string {
  if (sellers === 0 && items === 0) {
    return "You're clear. Nothing waiting on you.";
  }
  const parts: string[] = [];
  if (sellers > 0) {
    parts.push(`${sellers} seller${sellers === 1 ? '' : 's'} to chase.`);
  }
  if (items > 0) {
    const other = sellers > 0 ? 'other ' : '';
    parts.push(`${items} ${other}item${items === 1 ? '' : 's'} to review.`);
  }
  return parts.join(' ');
}
