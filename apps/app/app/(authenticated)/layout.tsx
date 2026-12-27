import { env } from '@/env';
import { getDashboardRole } from '@/lib/dashboard-role';
import { auth, currentUser, isFounder } from '@repo/auth/server';
import { secure } from '@repo/security';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { FounderShell } from './components/shell/founder-shell';
import { NotOnTheList } from './components/shell/not-on-the-list';

type AppLayoutProperties = {
  readonly children: ReactNode;
};

const AppLayout = async ({ children }: AppLayoutProperties) => {
  if (env.ARCJET_KEY) {
    await secure(['CATEGORY:PREVIEW']);
  }

  const user = await currentUser();
  const { redirectToSignIn } = await auth();

  if (!user) {
    return redirectToSignIn();
  }

  // Signed in is not the same as allowed in — see
  // packages/auth/require-founder.ts. The middleware checks every request
  // first (lib/founder-gate.ts); this is the second check, kept because a
  // layout check alone can be stepped round.
  // Rendered rather than thrown, so an unauthorised account gets a page that
  // says so, not a stack trace.
  if (!(await isFounder())) {
    // A marketer has one page (lib/dashboard-role.ts). Everything in this
    // route group is founder-only, so send them there rather than show a
    // dead end. This is also where they land straight after signing in.
    if ((await getDashboardRole()) === 'marketer') {
      redirect('/reports/marketing');
    }

    return <NotOnTheList />;
  }

  return <FounderShell>{children}</FounderShell>;
};

export default AppLayout;
