'use client';

import { useEffect, useRef } from 'react';
import { useLookAgain } from '../look-again';

/** Not on every glance: a phone call and back is one refresh. */
const MIN_GAP_MS = 20_000;

/**
 * Re-reads the page when the app comes back to the front: after a phone
 * call, or in the morning. A home-screen app is not reloaded by opening it,
 * so without this the list shows yesterday.
 */
export function useFreshList(active = true) {
  const lookAgain = useLookAgain();
  const last = useRef(Date.now());
  useEffect(() => {
    if (!active) {
      return;
    }
    const onShow = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - last.current > MIN_GAP_MS
      ) {
        last.current = Date.now();
        lookAgain();
      }
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [active, lookAgain]);
}
