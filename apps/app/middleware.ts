import { NOT_FOUNDER_REDIRECT, pathAccess } from '@/lib/founder-gate';
import { founderVerdict, readFounderRule } from '@repo/auth/founder-rule';
import { authMiddleware, clerkClient } from '@repo/auth/middleware';
import { noseconeMiddleware, noseconeOptions } from '@repo/security/middleware';
import { type NextMiddleware, NextResponse } from 'next/server';

// FLAGS_SECRET / noseconeOptionsWithToolbar removed when @repo/feature-flags
// was culled — the toolbar route no longer exists.
const securityHeaders = noseconeMiddleware(noseconeOptions);

/**
 * Email lookups, remembered for a minute per server instance. Only needed
 * when the founder list is by email; without it every page load and server
 * action would call Clerk's API. A lookup that fails is not remembered.
 * Taking a founder off the list can therefore take up to a minute to bite
 * here; requireFounder() in every action still checks at once.
 */
const EMAIL_TTL_MS = 60_000;
const emailCache = new Map<string, { emails: string[]; until: number }>();

const accountEmails = async (userId: string): Promise<string[] | null> => {
  const hit = emailCache.get(userId);
  if (hit && hit.until > Date.now()) {
    return hit.emails;
  }
  try {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const emails = user.emailAddresses.map((address) => address.emailAddress);
    emailCache.set(userId, { emails, until: Date.now() + EMAIL_TTL_MS });
    return emails;
  } catch (error) {
    console.error('[middleware] could not read the account emails', error);
    return null;
  }
};

/**
 * Founder pages are checked HERE, on every request, not only in their
 * layout (lib/founder-gate.ts says why). The rule is the one requireFounder()
 * uses (@repo/auth/founder-rule), so the two cannot disagree.
 */
export default authMiddleware(async (auth, request) => {
  if (pathAccess(request.nextUrl.pathname) === 'founder') {
    const { userId, orgId, redirectToSignIn } = await auth();
    if (!userId) {
      return redirectToSignIn({ returnBackUrl: request.url });
    }

    const rule = readFounderRule();
    let verdict = founderVerdict(rule, { userId, orgId });
    if (verdict === 'need_emails') {
      // A failed lookup counts as "not a founder": fail closed.
      const emails = await accountEmails(userId);
      verdict = founderVerdict(rule, { userId, orgId }, emails ?? []);
    }

    if (verdict !== 'founder') {
      // A marketer lands on their report; anyone else gets that page's
      // "Not authorised" (it checks the role itself).
      return NextResponse.redirect(new URL(NOT_FOUNDER_REDIRECT, request.url));
    }
  }

  return securityHeaders();
}) as unknown as NextMiddleware;

export const config = {
  matcher: [
    // Skip Next.js internals and files. A file is an address that ENDS like
    // one. Without the `$`, /inbox/j.docherty@... counted as a Word file, so
    // nobody was asked to sign in and the Inbox list went out (27 Dec 2026).
    // lib/no-such-file.ts has the same list of endings.
    '/((?!_next|.*\\.(?:html?|css|js|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)$).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
