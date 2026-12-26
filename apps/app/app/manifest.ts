import type { MetadataRoute } from 'next';

/**
 * The dashboard as a home-screen app (founders, 20 Dec 2026). Served at
 * /manifest.webmanifest, which the middleware skips, so it loads before
 * sign-in as the browser needs. It opens on Home: the Ask box, then who
 * needs you. See docs/PHONE-APP.md.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // The app's identity, not a page. Changing it would make phones that
    // already have the app see a different one.
    id: '/ask',
    name: 'Kept',
    short_name: 'Kept',
    description: 'Kept: every seller, and what to do next, on your phone.',
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f7f3ea',
    theme_color: '#1f332b',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      { name: 'Inbox', url: '/inbox' },
      { name: 'Pipeline', url: '/pipeline' },
    ],
  };
}
