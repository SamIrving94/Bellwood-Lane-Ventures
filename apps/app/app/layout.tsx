import './styles.css';
import { DesignSystemProvider } from '@repo/design-system';
import { fonts } from '@repo/design-system/lib/fonts';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

// The dashboard installs as a home-screen app (app/manifest.ts,
// docs/PHONE-APP.md). These make it look like one on iPhone too.
export const metadata: Metadata = {
  applicationName: 'Kept',
  appleWebApp: { capable: true, title: 'Kept', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f3ea' },
    { media: '(prefers-color-scheme: dark)', color: '#1f332b' },
  ],
};

type RootLayoutProperties = {
  readonly children: ReactNode;
};

const RootLayout = ({ children }: RootLayoutProperties) => (
  <html lang="en" className={fonts} suppressHydrationWarning>
    <body>
      {/* The provider brings the toasts. A second Toaster here showed every
          message twice, and left a copy behind after Undo. */}
      <DesignSystemProvider>{children}</DesignSystemProvider>
    </body>
  </html>
);

export default RootLayout;
