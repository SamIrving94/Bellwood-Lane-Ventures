/**
 * Marketing access: who may open the Marketing report, and nothing else.
 *
 * WHY (founder, 13 Dec 2026): the dashboard had one door, founder or not.
 * The freelancer running the Google and Meta ads needs to see which advert
 * produced which enquiry and what became of it. Letting them through the
 * founder door would also hand over offers, valuations, the deal email log,
 * Settings and the button that releases vendor emails.
 *
 * The list lives in `Setting` (key below), edited from Settings → Marketing
 * access, so adding or removing someone needs no deploy. This file is pure
 * (no database, no Clerk) so the rules are unit-tested; the reads are in
 * ./dashboard-role.ts.
 *
 * Founder access is NOT here and does not change: it stays on the env
 * allowlist in packages/auth/require-founder.ts.
 */

export const MARKETING_ACCESS_KEY = 'access.marketing';

/** A freelancer or two. A long list means this is the wrong tool. */
export const MAX_MARKETING_VIEWERS = 10;

export type MarketingViewer = {
  email: string;
  /** ISO time the founder added them. */
  addedAt: string;
  /** Clerk user id of the founder who added them. */
  addedBy: string | null;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL = 254;

/** Lower-cased and trimmed, or null when it is not an email address. */
export const normaliseViewerEmail = (raw: unknown): string | null => {
  if (typeof raw !== 'string') {
    return null;
  }
  const email = raw.trim().toLowerCase();
  return email.length <= MAX_EMAIL && EMAIL.test(email) ? email : null;
};

/**
 * Read the stored list. Anything that is not a well-formed entry is dropped:
 * a damaged setting must never let someone in, so the failure mode of a bad
 * value is "nobody", not "everybody".
 */
export const parseMarketingViewers = (value: unknown): MarketingViewer[] => {
  const raw = (value as { viewers?: unknown } | null)?.viewers;
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set<string>();
  const viewers: MarketingViewer[] = [];
  for (const entry of raw) {
    const e = entry as Partial<MarketingViewer> | null;
    const email = normaliseViewerEmail(e?.email);
    if (!email || seen.has(email)) {
      continue;
    }
    seen.add(email);
    viewers.push({
      email,
      addedAt: typeof e?.addedAt === 'string' ? e.addedAt : '',
      addedBy: typeof e?.addedBy === 'string' ? e.addedBy : null,
    });
  }
  return viewers;
};

export type AddViewerResult =
  | { ok: true; viewers: MarketingViewer[] }
  | { ok: false; error: string };

export const addMarketingViewer = (
  viewers: MarketingViewer[],
  input: { email: string; addedBy: string | null; now: Date }
): AddViewerResult => {
  const email = normaliseViewerEmail(input.email);
  if (!email) {
    return {
      ok: false,
      error: 'That does not look like an email address.',
    };
  }
  if (viewers.some((v) => v.email === email)) {
    return { ok: false, error: `${email} already has access.` };
  }
  if (viewers.length >= MAX_MARKETING_VIEWERS) {
    return {
      ok: false,
      error: `That is the limit (${MAX_MARKETING_VIEWERS}). Remove someone first.`,
    };
  }
  return {
    ok: true,
    viewers: [
      ...viewers,
      { email, addedAt: input.now.toISOString(), addedBy: input.addedBy },
    ],
  };
};

export const removeMarketingViewer = (
  viewers: MarketingViewer[],
  email: string
): MarketingViewer[] => {
  const target = normaliseViewerEmail(email);
  return viewers.filter((v) => v.email !== target);
};

/**
 * Is this signed-in account on the list?
 *
 * `verifiedEmails` must be only the addresses Clerk has VERIFIED. Sign-up is
 * open, so an account can carry any address it types in; only a verified one
 * proves the person owns that inbox. The caller filters (dashboard-role.ts).
 */
export const isMarketingViewer = (
  verifiedEmails: string[],
  viewers: MarketingViewer[]
): boolean => {
  if (viewers.length === 0) {
    return false;
  }
  const allowed = new Set(viewers.map((v) => v.email));
  return verifiedEmails.some((raw) => {
    const email = normaliseViewerEmail(raw);
    return email !== null && allowed.has(email);
  });
};
