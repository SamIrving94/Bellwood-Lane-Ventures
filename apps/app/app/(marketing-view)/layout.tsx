import { env } from '@/env';
import { getDashboardRole } from '@/lib/dashboard-role';
import { UserButton } from '@repo/auth/client';
import { auth } from '@repo/auth/server';
import { secure } from '@repo/security';
import Link from 'next/link';
import type { ReactNode } from 'react';

type MarketingViewLayoutProperties = {
  readonly children: ReactNode;
};

/**
 * The shell for pages a MARKETER may open (lib/dashboard-role.ts). Today
 * that is one page: the Marketing report.
 *
 * Deliberately not the founder shell: no sidebar, no concierge, no what's-new
 * popup. Every link in those leads somewhere a marketer is not allowed, and
 * a founder who opens this page sees exactly what the marketer sees.
 *
 * This layout is NOT the access check. Each page and route in this group
 * checks the role itself; this only draws the frame and the dead end.
 */
const MarketingViewLayout = async ({
  children,
}: MarketingViewLayoutProperties) => {
  if (env.ARCJET_KEY) {
    await secure(['CATEGORY:PREVIEW']);
  }

  const { userId, redirectToSignIn } = await auth();
  if (!userId) {
    return redirectToSignIn();
  }

  const role = await getDashboardRole();
  if (!role) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <div className="max-w-md space-y-2 text-center">
          <h1 className="font-semibold text-lg">Not authorised</h1>
          <p className="text-muted-foreground text-sm">
            This account does not have access to this page. If you were invited,
            sign in with the email address the invitation was for.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b px-6">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-base tracking-tight">
            kept<span className="text-wax">.</span>
          </span>
          <span className="text-muted-foreground text-sm">
            Marketing report
          </span>
        </div>
        <div className="flex items-center gap-4">
          {role === 'founder' && (
            <Link
              href="/"
              className="text-muted-foreground text-sm hover:underline"
            >
              ← Back to dashboard
            </Link>
          )}
          <UserButton />
        </div>
      </header>
      {children}
    </div>
  );
};

export default MarketingViewLayout;
