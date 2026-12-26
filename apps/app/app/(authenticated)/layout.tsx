import { env } from '@/env';
import { getDashboardRole } from '@/lib/dashboard-role';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { auth, currentUser, isFounder } from '@repo/auth/server';
import { SidebarProvider } from '@repo/design-system/components/ui/sidebar';
import { secure } from '@repo/security';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { ConfirmProvider } from './components/confirm';
import { FindProvider } from './components/find/find';
import { NeedsProvider } from './components/seller/needs-context';
import { SellerSheetProvider } from './components/seller/seller-sheet';
import { ServiceWorker } from './components/service-worker';
import { OfflineBar } from './components/shell/offline-bar';
import { GlobalSidebar } from './components/sidebar';
import { UnsentWatch } from './components/thread/unsent-watch';
import { SpeechProvider } from './components/voice-note-recorder';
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

  // The red badge: sellers who need a person now, the same number and the
  // same list as Home (founder, 24 Dec 2026). A failed read shows no badge.
  const { count, items } = await loadNeedsYou();

  // Hidden on purpose stays hidden: the menu remembers across a refresh.
  const menuOpen = (await cookies()).get('sidebar_state')?.value !== 'false';

  return (
    <SidebarProvider defaultOpen={menuOpen}>
      <a
        href="#main"
        className="sr-only z-[70] rounded-lg bg-foreground px-4 py-3 font-semibold text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to the page
      </a>
      <NeedsProvider count={count} ids={items.map((n) => n.card.id)}>
        <ConfirmProvider>
          <FindProvider>
            {/* Round every page: "How did it go?" must outlive a list refresh. */}
            <SellerSheetProvider>
              <SpeechProvider ready={Boolean(process.env.OPENAI_API_KEY)}>
                <GlobalSidebar>{children}</GlobalSidebar>
              </SpeechProvider>
            </SellerSheetProvider>
          </FindProvider>
        </ConfirmProvider>
      </NeedsProvider>
      <UnsentWatch />
      <WhatsNewPopup />
      <OfflineBar />
      <ServiceWorker />
    </SidebarProvider>
  );
};

export default AppLayout;
