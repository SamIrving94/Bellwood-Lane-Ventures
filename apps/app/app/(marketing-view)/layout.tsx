import { env } from '@/env';
import { getDashboardRole } from '@/lib/dashboard-role';
import { whoIs } from '@/lib/who';
import { auth, currentUser } from '@repo/auth/server';
import { secure } from '@repo/security';
import type { ReactNode } from 'react';
import { BarAccount } from '../(authenticated)/components/shell/account-menu';
import { FounderShell } from '../(authenticated)/components/shell/founder-shell';
import { NotOnTheList } from '../(authenticated)/components/shell/not-on-the-list';
import { Wordmark } from '../(authenticated)/components/wordmark';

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
    return <NotOnTheList />;
  }

  return (
    <div data-plain className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-background/95 px-4 backdrop-blur-lg md:px-10">
        <Wordmark className="h-[1.375rem]" />
        <BarAccount start={whoIs(await currentUser())} />
      </header>
      {children}
    </div>
  );
};

export default MarketingViewLayout;
