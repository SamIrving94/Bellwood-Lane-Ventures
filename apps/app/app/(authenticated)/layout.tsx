import { env } from '@/env';
import { getDashboardRole } from '@/lib/dashboard-role';
import { auth, currentUser, isFounder } from '@repo/auth/server';
import { secure } from '@repo/security';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { FounderShell } from './components/shell/founder-shell';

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
  // Rendered rather than thrown so an unauthorised account gets a dead end,
  // not a stack trace.
  if (!(await isFounder())) {
    // A marketer has one page (lib/dashboard-role.ts). Everything in this
    // route group is founder-only, so send them there rather than show a
    // dead end. This is also where they land straight after signing in.
    if ((await getDashboardRole()) === 'marketer') {
      redirect('/reports/marketing');
    }

    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <div className="max-w-md space-y-2 text-center">
          <h1 className="font-serif text-3xl">You are not on the list</h1>
          <p className="text-base text-muted-foreground">
            This account cannot open Kept.
          </p>
          <p className="text-muted-foreground text-sm">
            Are you a founder? The list is the FOUNDER_USER_IDS setting on
            Vercel. The deployment logs give the exact reason.
          </p>
        </div>
      </div>
    );
  }

  return <FounderShell>{children}</FounderShell>;
};

export default AppLayout;
