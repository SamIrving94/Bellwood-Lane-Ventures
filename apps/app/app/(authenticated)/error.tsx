'use client';

import { CloudOffIcon, HomeIcon, RotateCwIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useTransition } from 'react';
import {
  MAIN_ACTION,
  MessagePage,
  SIDE_ACTION,
} from './components/shell/message-page';

const RELOADED = 'kept.reloaded-at';

/** Part of an old version of the app that is no longer on the server. */
const isOldVersion = (error: Error): boolean =>
  error.name === 'ChunkLoadError' ||
  /loading (css )?chunk|dynamically imported module/i.test(error.message);

/**
 * A page that could not be shown. The menu stays, so there is always a way
 * out. Straight after an update an open app can ask for a file that has gone:
 * loading the page again fixes that, so it does so by itself, once.
 */
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [trying, startTrying] = useTransition();

  useEffect(() => {
    if (!isOldVersion(error)) {
      return;
    }
    const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
    if (Date.now() - last > 60_000) {
      sessionStorage.setItem(RELOADED, String(Date.now()));
      window.location.reload();
    }
  }, [error]);

  return (
    <MessagePage
      icon={CloudOffIcon}
      title="This page did not load"
      actions={
        <>
          <button
            type="button"
            disabled={trying}
            data-press
            className={MAIN_ACTION}
            onClick={() =>
              startTrying(() => {
                router.refresh();
                reset();
              })
            }
          >
            <RotateCwIcon
              aria-hidden
              className={`size-5 ${trying ? 'animate-spin' : ''}`}
            />
            {trying ? 'Trying' : 'Try again'}
          </button>
          <Link href="/" className={SIDE_ACTION}>
            <HomeIcon aria-hidden className="size-5" />
            Home
          </Link>
        </>
      }
      small={error.digest ? `Error code ${error.digest}` : null}
    >
      <p>Nothing you saved is lost. Check your internet, then try again.</p>
    </MessagePage>
  );
}
