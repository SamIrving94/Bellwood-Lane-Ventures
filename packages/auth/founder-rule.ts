/**
 * THE FOUNDER RULE, IN ONE PLACE
 * ------------------------------
 * Two callers decide "is this session a founder?":
 * - `requireFounder()` / `isFounder()` (./require-founder.ts), used by every
 *   server action, API route and layout;
 * - the dashboard middleware (apps/app/middleware.ts), which checks every
 *   page request, because a layout is not re-run on every navigation.
 *
 * They must never disagree, so the rule is here and both call it. No
 * `server-only` import: the middleware runs on the edge.
 *
 * RULES, IN ORDER
 * 1. Neither `FOUNDER_USER_IDS` nor `FOUNDER_EMAIL_ALLOWLIST` set: a Clerk
 *    organisation member is a founder, anyone else is not.
 * 2. The Clerk user id is in `FOUNDER_USER_IDS`: founder.
 * 3. `FOUNDER_EMAIL_ALLOWLIST` set: founder when any email on the account
 *    matches (case ignored). The caller has to fetch the emails, so the
 *    rule says `need_emails` first and only fetches when it must.
 * 4. Otherwise: not a founder.
 */

export const parseList = (raw: string | undefined): string[] =>
  (raw ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

export type FounderRule = {
  ids: string[];
  /** Lower case. */
  emails: string[];
};

export const readFounderRule = (
  source: Record<string, string | undefined> = process.env
): FounderRule => ({
  ids: parseList(source.FOUNDER_USER_IDS),
  emails: parseList(source.FOUNDER_EMAIL_ALLOWLIST).map((email) =>
    email.toLowerCase()
  ),
});

/** True when neither list is set, so organisation membership decides. */
export const usesOrgFallback = (rule: FounderRule): boolean =>
  rule.ids.length === 0 && rule.emails.length === 0;

export type FounderVerdict = 'founder' | 'not_founder' | 'need_emails';

/**
 * The decision. Pass `emails` once you have them; leave it out to learn
 * whether you need them at all (most founders match on id or org first).
 */
export const founderVerdict = (
  rule: FounderRule,
  session: { userId: string; orgId: string | null | undefined },
  emails?: readonly string[]
): FounderVerdict => {
  if (usesOrgFallback(rule)) {
    return session.orgId ? 'founder' : 'not_founder';
  }

  if (rule.ids.includes(session.userId)) {
    return 'founder';
  }

  if (rule.emails.length === 0) {
    return 'not_founder';
  }

  if (!emails) {
    return 'need_emails';
  }

  return emails.some((email) => rule.emails.includes(email.toLowerCase()))
    ? 'founder'
    : 'not_founder';
};
