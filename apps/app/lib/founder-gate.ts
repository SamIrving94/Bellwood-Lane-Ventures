/**
 * WHICH DASHBOARD PATHS THE MIDDLEWARE KEEPS FOR FOUNDERS
 * -------------------------------------------------------
 * Pages under `(authenticated)` were checked in their layout only. Next.js
 * does not re-run a layout on every navigation, and a request can ask for
 * just a page's data, so the layout check could be stepped round: by any
 * signed-in account, and by a signed-out visitor too. The middleware runs on
 * every request, so it is where the founder check lives now
 * (apps/app/middleware.ts). The layout keeps its own check as well.
 *
 * Fail closed: every path is founder-only unless it is listed here. A new
 * page is protected the day it ships, with nothing to remember.
 *
 * What is open, and why it is safe:
 * - sign-in and sign-up: the way in.
 * - `/api`: every route handler checks the caller itself (`requireFounder`,
 *   a cron or webhook secret, or a signature). Redirecting a webhook to a
 *   sign-in page would break it.
 * - `/reports/marketing`: the marketer's one page. The page and its CSV
 *   route each check `getDashboardRole()` themselves.
 * - `/ingest` (analytics proxy) and `/monitoring` (error tunnel): no data.
 */

const OPEN_PREFIXES = [
  '/sign-in',
  '/sign-up',
  '/api',
  '/trpc',
  '/reports/marketing',
  '/ingest',
  '/monitoring',
  '/.well-known',
] as const;

/** Where a signed-in account that is not a founder is sent. */
export const NOT_FOUNDER_REDIRECT = '/reports/marketing';

const matchesPrefix = (pathname: string, prefix: string): boolean =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export type PathAccess = 'open' | 'founder';

export const pathAccess = (pathname: string): PathAccess =>
  OPEN_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))
    ? 'open'
    : 'founder';
