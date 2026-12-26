import { env } from '@/env';
import { getDashboardRole } from '@/lib/dashboard-role';
import { UserButton } from '@repo/auth/client';
import { auth } from '@repo/auth/server';
import { secure } from '@repo/security';
import type { ReactNode } from 'react';
import { FounderShell } from '../(authenticated)/components/shell/founder-shell';

type MarketingViewLayoutProperties = {
  readonly children: ReactNode;
};

/**
 * The shell for pages a MARKETER may open (lib/dashboard-role.ts). Today
 * that is one page: the Marketing report.
 *
 * A marketer gets a plain bar and nothing else: every link in the founders'
 * menu leads somewhere they are not allowed. A founder keeps the menu they
 * came from, and sees the same page inside it.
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
  if (role === 'founder') {
    return <FounderShell>{children}</FounderShell>;
  }
  if (role !== 'marketer') {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <div className="max-w-md space-y-2 text-center">
          <h1 className="font-serif text-3xl">You are not on the list</h1>
          <p className="text-base text-muted-foreground">
            This account cannot open this page. If you were invited, sign in
            with the email address the invitation was for.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div data-plain className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-background/95 px-4 backdrop-blur-lg md:px-10">
        <span className="font-bold text-[1.375rem] tracking-[-0.045em]">
          kept<span className="text-wax">.</span>
        </span>
        <UserButton />
      </header>
      {children}
    </div>
  );
};

export default MarketingViewLayout;
