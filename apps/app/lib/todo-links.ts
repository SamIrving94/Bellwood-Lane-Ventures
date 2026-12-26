import type { ActionType, AgentName } from '@repo/database';

/**
 * Where each to-do is dealt with. One job, one place: a draft is posted from
 * Marketing or sent from Outreach, an email is filed in the email log, and
 * only what has no page of its own opens on the To do page. Pure, tested
 * (__tests__/todo-links.test.ts).
 */

export type TodoLike = {
  id: string;
  type: ActionType;
  agent: AgentName;
  title: string;
  dealId: string | null;
  metadata: unknown;
};

/** Written by the marketing jobs, for a person to post. */
export const POST_TYPES: ActionType[] = [
  'approve_ig_post',
  'approve_linkedin_post',
  'approve_case_study',
  'approve_paid_ad_copy',
];

/** Emails for a person to send, to agents and solicitors. */
export const SEND_TYPES: ActionType[] = [
  'approve_outreach_draft',
  'approve_solicitor_outreach',
];

const text = (metadata: unknown, key: string): string | null => {
  const value =
    metadata && typeof metadata === 'object' && !Array.isArray(metadata)
      ? (metadata as Record<string, unknown>)[key]
      : null;
  return typeof value === 'string' && value ? value : null;
};

/** Pages that have moved since the link was stored. */
const MOVED: [RegExp, string][] = [
  [/^\/outreach\/holds\b.*$/, '/outreach'],
  [/^\/marketing\/queue\b.*$/, '/marketing'],
  [/^\/contacts\b.*$/, '/outreach?tab=people'],
];

export const movedLink = (link: string): string => {
  for (const [old, to] of MOVED) {
    if (old.test(link)) {
      return to;
    }
  }
  return link;
};

/** The page that deals with it, or null when only the To do page can. */
export function todoPlace(t: TodoLike): string | null {
  const guide = text(t.metadata, 'guidePostId');
  if (t.type === 'approve_blog_draft') {
    return guide ? `/marketing/guides/${guide}` : '/marketing/guides';
  }
  if (POST_TYPES.includes(t.type)) {
    return `/marketing#${t.id}`;
  }
  // A check on an email that is already waiting there.
  if (text(t.metadata, 'outreachHoldId')) {
    return '/outreach';
  }
  if (SEND_TYPES.includes(t.type)) {
    return `/outreach#${t.id}`;
  }
  if (t.type === 'review_appraisal') {
    return `/appraisals#${t.id}`;
  }
  return null;
}

/** Where there is more to see about it. */
export function todoLink(t: TodoLike): string | null {
  const stored = text(t.metadata, 'link');
  if (stored) {
    return movedLink(stored);
  }
  if (t.dealId) {
    return `/deals/${t.dealId}`;
  }
  const quote = text(t.metadata, 'quoteRequestId');
  if (quote) {
    return `/quotes/${quote}`;
  }
  if (t.type === 'review_leads') {
    return /auction/i.test(t.title) ? '/auctions' : '/leads';
  }
  return null;
}

/** From Home: straight to the job where it has a page, else to its row. */
export function todoHref(t: TodoLike): string {
  const place = todoPlace(t);
  if (place) {
    return place;
  }
  const stored = text(t.metadata, 'link');
  return stored ? movedLink(stored) : `/actions#${t.id}`;
}

const NAMES: [RegExp, string][] = [
  [/^\/deals\/email-log/, 'Open the email log'],
  [/^\/deals\/./, 'Open the seller'],
  [/^\/inbox\/seller\/./, 'Open the seller'],
  [/^\/inbox/, 'Open Inbox'],
  [/^\/pipeline/, 'Open Pipeline'],
  [/^\/leads\/./, 'Open the home'],
  [/^\/leads/, 'Open Scout'],
  [/^\/auctions/, 'Open Auctions'],
  [/^\/appraisals/, 'Open Deep appraisals'],
  [/^\/quotes\/./, 'Open the enquiry'],
  [/^\/documents/, 'Open Documents'],
  [/^\/outreach/, 'Open Outreach'],
  [/^\/marketing\/guides\/./, 'Open the guide'],
  [/^\/marketing/, 'Open Marketing'],
  [/^\/network/, 'Open the field network'],
  [/^\/investors/, 'Open Investors'],
  [/^\/settings/, 'Open Settings'],
];

/** What the button to it says. */
export const linkWords = (link: string): string =>
  NAMES.find(([shape]) => shape.test(link))?.[1] ?? 'Open it';
