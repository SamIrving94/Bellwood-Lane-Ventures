'use client';

import { useEffect } from 'react';

/**
 * Registers /sw.js: push alerts, and the "no internet" page. It keeps no app
 * page and no data. Turning alerts on lives in Settings → Phone app.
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
