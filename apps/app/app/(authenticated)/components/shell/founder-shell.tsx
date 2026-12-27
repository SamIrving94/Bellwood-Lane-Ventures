import { loadBackOn } from '@/lib/away';
import { changeStamp } from '@/lib/changes';
import { isPhone } from '@/lib/is-phone';
import { timesTaken } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { whoIs } from '@/lib/who';
import { canTranscribe } from '@repo/ai/transcribe';
import { currentUser } from '@repo/auth/server';
import { cookies, headers } from 'next/headers';
import type { ReactNode } from 'react';
import { ConfirmProvider } from '../confirm';
import { DoubleTap } from '../double-tap';
import { FindProvider } from '../find/find';
import { Layers } from '../layers';
import { LookAgain } from '../look-again';
import { NeedsProvider } from '../seller/needs-context';
import { SellerSheetProvider } from '../seller/seller-sheet';
import { TapsProvider } from '../seller/taps';
import { ServiceWorker } from '../service-worker';
import { UnsentWatch } from '../thread/unsent-watch';
import { TourProvider } from '../tour/tour-provider';
import { SpeechProvider } from '../voice-note-recorder';
import { WhatsNewPopup } from '../whats-new-popup';
import { Frame } from './frame';
import { KeepFresh } from './keep-fresh';
import { RAIL_COOKIE } from './nav';
import { Notices } from './notices';
import { PageArea } from './page-area';
import { Rail } from './rail';

/**
 * The menu, the bars and everything that follows a founder from page to page.
 * It does not check who is asking: each layout that uses it does that first.
 */
export async function FounderShell({ children }: { children: ReactNode }) {
  // The red badge: sellers who need a person now, the same number and the
  // same list as Home (founder, 24 Dec 2026). A failed read shows no badge.
  // The mark goes first: what changes while the rest is read is seen next time.
  const [stamp, needs, backOn, user] = await Promise.all([
    changeStamp(),
    loadNeedsYou(),
    loadBackOn(),
    // Only for the name in the menu: not worth losing the page over.
    currentUser().catch(() => null),
  ]);

  // Made small on purpose stays small: the menu remembers across a refresh.
  const wide = (await cookies()).get(RAIL_COOKIE)?.value !== 'false';
  const phone = isPhone((await headers()).get('user-agent'));

  return (
    <Frame wideAtStart={wide} phone={phone}>
      <a
        href="#main"
        className="sr-only z-[70] rounded-lg bg-foreground px-4 py-3 font-semibold text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to the page
      </a>
      <NeedsProvider
        count={needs.count}
        ids={needs.items.map((n) => n.card.id)}
        diary={{ taken: timesTaken(needs), backOn }}
      >
        <TapsProvider>
          <ConfirmProvider>
            <FindProvider>
              {/* Round the sheet: "Say how it went" is in it. */}
              <SpeechProvider ready={canTranscribe()}>
                {/* Round every page: "How did it go?" must outlive a list
                    refresh. */}
                <SellerSheetProvider>
                  <TourProvider>
                    <Rail who={whoIs(user)} />
                    <PageArea>{children}</PageArea>
                  </TourProvider>
                </SellerSheetProvider>
              </SpeechProvider>
            </FindProvider>
          </ConfirmProvider>
        </TapsProvider>
      </NeedsProvider>
      <DoubleTap />
      <Layers />
      <LookAgain />
      <KeepFresh read={{ stamp }} />
      <UnsentWatch />
      <WhatsNewPopup />
      <Notices />
      <ServiceWorker />
    </Frame>
  );
}
