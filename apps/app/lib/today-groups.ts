import type { ActionPriority, ActionType, AgentName } from '@repo/database';

/**
 * Sorts the open to-dos (Home's "When you have time", and the To do page)
 * into a few plain groups, so the page is a short list of headings, not one long scroll
 * (founder, 24 Dec 2026). Display only: it never changes, hides or closes
 * an item.
 */

export type TodayAction = {
  type: ActionType;
  priority: ActionPriority;
  agent: AgentName;
  createdAt: Date;
  metadata: unknown;
};

/**
 * Left off Home. "Stuck in a stage" warnings are about sellers who are
 * already on the list, or who have a next step booked and so are not stuck.
 * Showing them again made one seller two jobs (founder, 24 Dec 2026). The To
 * do page leaves them off too: who is quiet has one rule (needs-you.ts).
 */
export const NOT_ON_TODAY: ActionType[] = ['sla_breach'];

export const TODAY_GROUPS = [
  { key: 'sellers', label: 'Messages, calls and offers' },
  { key: 'leads', label: 'New homes to look at' },
  { key: 'marketing', label: 'Marketing' },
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
  // A check on an email to a seller. The agents' emails share its type.
  if (a.type === 'approve_outreach_draft' && a.agent === 'liaison') {
    return 'sellers';
  }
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

/** What many of one kind are called together, and the page that has them. */
const TOGETHER: Partial<
  Record<ActionType, { say: (n: number) => string; href: string }>
> = {
  approve_outreach_draft: {
    say: (n) => `${n} emails to estate agents`,
    href: '/outreach',
  },
  approve_solicitor_outreach: {
    say: (n) => `${n} emails to solicitors`,
    href: '/outreach',
  },
  approve_ig_post: {
    say: (n) => `${n} Instagram posts`,
    href: '/marketing',
  },
  approve_paid_ad_copy: { say: (n) => `${n} adverts`, href: '/marketing' },
  approve_blog_draft: {
    say: (n) => `${n} guides to read`,
    href: '/marketing/guides',
  },
  review_appraisal: {
    say: (n) => `${n} appraisals to read`,
    href: '/appraisals',
  },
};

export type TodoRow = {
  id: string;
  title: string;
  href: string;
  type: ActionType;
  agent: AgentName;
  urgent: boolean;
  createdAt: Date;
};

/**
 * Nine emails to estate agents are one job on one page, so they are one line
 * and not nine. It stands where the first of them stood.
 */
export function rowsTogether(items: TodoRow[]): TodoRow[] {
  const alike = (a: TodoRow, b: TodoRow) =>
    a.type === b.type && a.agent === b.agent;
  return items.flatMap((item, i) => {
    const together = item.agent === 'liaison' ? null : TOGETHER[item.type];
    const all = together ? items.filter((other) => alike(other, item)) : [];
    if (!together || all.length < 2) {
      return [item];
    }
    if (items.findIndex((other) => alike(other, item)) !== i) {
      return [];
    }
    return [
      {
        ...item,
        title: together.say(all.length),
        href: together.href,
        urgent: all.some((a) => a.urgent),
        createdAt: new Date(Math.max(...all.map((a) => a.createdAt.getTime()))),
      },
    ];
  });
}
