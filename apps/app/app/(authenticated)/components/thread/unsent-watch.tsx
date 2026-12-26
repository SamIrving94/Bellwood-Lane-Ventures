'use client';

import { VIA_WORD, sellerAt } from '@/lib/seller-people';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { openPage } from '../layers';
import { tell } from '../notice';
import { useFrame } from '../shell/frame';
import { firstUnsent, watchOutbox } from './outbox';

const nothing = () => null;

/**
 * A message is sent behind the page, so it can fail after you have moved on,
 * or be found unsent when the app is opened again. Either way it is said,
 * wherever you are, and it stays up until it is looked at or put away.
 */
export function UnsentWatch() {
  const unsent = useSyncExternalStore(watchOutbox, firstUnsent, nothing);
  const here = decodeURIComponent(usePathname());
  const { both } = useFrame();
  const seller = both ? sellerAt(here)?.dealId : null;

  useEffect(() => {
    if (!unsent) {
      return;
    }
    // Where the conversation is on the page, the message itself says so.
    const path = decodeURIComponent(unsent.path);
    if (path === here || (seller && sellerAt(path)?.dealId === seller)) {
      return;
    }
    const { message } = unsent;
    const what = VIA_WORD[message.via].toLowerCase();
    return tell(
      message.via === 'note'
        ? 'A note was not saved.'
        : `Your ${what} to ${message.to} did not go.`,
      {
        as: 'stays',
        action: { label: 'Open', onClick: () => openPage(unsent.path) },
      }
    );
  }, [unsent, here, seller]);

  return null;
}
