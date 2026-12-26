'use client';

import { VIA_WORD } from '@/lib/seller-people';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { openPage } from '../layers';
import { tell } from '../notice';
import { firstUnsent, watchOutbox } from './outbox';

const nothing = () => null;

/**
 * A message is sent behind the page, so it can fail after you have moved on,
 * or be found unsent when the app is opened again. Either way it is said,
 * wherever you are, and it stays up until it is looked at or put away.
 */
export function UnsentWatch() {
  const unsent = useSyncExternalStore(watchOutbox, firstUnsent, nothing);
  const here = usePathname();

  useEffect(() => {
    // On that page the message itself says so.
    if (
      !unsent ||
      decodeURIComponent(unsent.path) === decodeURIComponent(here)
    ) {
      return;
    }
    const { path, message } = unsent;
    const what = VIA_WORD[message.via].toLowerCase();
    return tell(
      message.via === 'note'
        ? 'A note was not saved.'
        : `Your ${what} to ${message.to} did not go.`,
      {
        as: 'stays',
        action: { label: 'Open', onClick: () => openPage(path) },
      }
    );
  }, [unsent, here]);

  return null;
}
