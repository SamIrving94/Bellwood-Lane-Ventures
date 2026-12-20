'use client';

import { useEffect } from 'react';

/**
 * Registers /sw.js (push alerts only, it caches nothing) so a phone that
 * turned alerts on keeps the newest copy. Turning alerts on lives in
 * Settings → Phone app.
 */
export function ServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .catch(() => undefined);
    }
  }, []);
  return null;
}
