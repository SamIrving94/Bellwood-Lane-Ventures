'use client';

import { useEffect } from 'react';
import { useLookAgain } from '../look-again';

const LOOK_EVERY_MS = 20_000;

/**
 * Looks for new messages while a conversation is open: every 20 seconds, and
 * at once when the app comes back to the front.
 */
export function FreshThread() {
  const lookAgain = useLookAgain();
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible') {
        lookAgain();
      }
    };
    const timer = window.setInterval(look, LOOK_EVERY_MS);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [lookAgain]);
  return null;
}
