/*
 * Kept service worker: push alerts only (docs/PHONE-APP.md).
 *
 * It caches nothing on purpose. Every page is live data behind sign-in, and a
 * cached copy could show a founder an old pipeline. No fetch handler, so the
 * browser handles every request exactly as it would without this file.
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let alert = {
    title: 'Kept',
    body: 'Something new on the pipeline',
    url: '/ask',
    tag: 'kept',
  };
  try {
    if (event.data) {
      alert = { ...alert, ...event.data.json() };
    }
  } catch {
    // A payload we cannot read still shows the plain alert.
  }
  event.waitUntil(
    self.registration.showNotification(alert.title, {
      body: alert.body,
      tag: alert.tag,
      renotify: true,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      data: { url: alert.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || '/ask';
  // Only ever open a page of this app.
  const target = new URL(path, self.location.origin);
  if (target.origin !== self.location.origin) {
    return;
  }
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of windows) {
        if ('focus' in client) {
          await client.focus();
          if ('navigate' in client) {
            await client.navigate(target.href);
          }
          return;
        }
      }
      await self.clients.openWindow(target.href);
    })()
  );
});
