/*
 * Kept service worker: push alerts, and one page for "no internet"
 * (docs/PHONE-APP.md).
 *
 * It keeps NO app page and NO data on the phone. Every page is live and behind
 * sign-in, and a kept copy could show a founder an old pipeline. The only thing
 * stored is /offline.html, which has no data in it: without it, opening the app
 * with no signal showed the browser's own error, and the app looked broken.
 */

const OFFLINE_PAGE = '/offline.html';
// Change the number when offline.html changes, so phones fetch it again.
const STORE = 'kept-offline-1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STORE)
      .then((store) =>
        store.add(new Request(OFFLINE_PAGE, { cache: 'reload' }))
      )
      // Alerts matter more than this page. Never fail to install over it.
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name !== STORE)
          .map((name) => caches.delete(name))
      );
      // Lets the browser ask for the page while this file is still waking up,
      // so opening the app is no slower for having it.
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  // Only whole pages. Everything else goes straight to the network, exactly as
  // it would without this file.
  if (event.request.mode !== 'navigate') {
    return;
  }
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) || (await fetch(event.request));
      } catch (error) {
        const page = await caches.match(OFFLINE_PAGE);
        if (page) {
          return page;
        }
        throw error;
      }
    })()
  );
});

self.addEventListener('push', (event) => {
  let alert = {
    title: 'Kept',
    body: 'Something new on the pipeline',
    url: '/',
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
  const path = (event.notification.data && event.notification.data.url) || '/';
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
