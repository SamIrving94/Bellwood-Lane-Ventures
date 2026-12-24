import { env } from '@/env';
import { getDashboardRole } from '@/lib/dashboard-role';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { auth, currentUser, isFounder } from '@repo/auth/server';
import { SidebarProvider } from '@repo/design-system/components/ui/sidebar';
import { secure } from '@repo/security';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { ConciergeOverlay } from './components/concierge-overlay';
import { SellerSheetProvider } from './components/seller/seller-sheet';
import { ServiceWorker } from './components/service-worker';
import { GlobalSidebar } from './components/sidebar';
import { WhatsNewPopup } from './components/whats-new-popup';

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
          <h1 className="font-semibold text-lg">Not authorised</h1>
          <p className="text-muted-foreground text-sm">
            This account does not have access to this dashboard.
          </p>
          <p className="text-muted-foreground text-xs">
            If you are a founder seeing this, access is granted by the
            FOUNDER_USER_IDS environment variable. Check the deployment logs for
            the exact reason.
          </p>
        </div>
      </div>
    );
  }

  // The red badge: sellers who need a person now, the same number and the
  // same list as Home (founder, 24 Dec 2026). A failed read shows no badge.
  const { count } = await loadNeedsYou();

  return (
    <SidebarProvider>
      {/* Round every page: "How did it go?" must outlive a list refresh. */}
      <SellerSheetProvider>
        <GlobalSidebar needsCount={count}>{children}</GlobalSidebar>
      </SellerSheetProvider>
      <ConciergeOverlay />
      <WhatsNewPopup />
      <ServiceWorker />
    </SidebarProvider>
  );
};

export default AppLayout;
