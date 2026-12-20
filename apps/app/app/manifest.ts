import type { MetadataRoute } from 'next';

/**
 * The dashboard as a home-screen app (founders, 20 Dec 2026). Served at
 * /manifest.webmanifest, which the middleware skips, so it loads before
 * sign-in as the browser needs. It opens on /ask: "Ask Kept" is the first
 * thing a founder sees. See docs/PHONE-APP.md.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/ask',
    name: 'Kept',
    short_name: 'Kept',
    description: 'Kept: leads, sellers and the pipeline, on your phone.',
    start_url: '/ask?source=app',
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
      { name: 'Pipeline', url: '/pipeline' },
      { name: 'Today', url: '/' },
    ],
  };
}
