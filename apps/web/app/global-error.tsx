'use client';

import { SorryPage } from '@/components/sorry-page';
import { publicFonts } from '@repo/design-system/lib/public-fonts';
import { useEffect } from 'react';
import './styles.css';

/** The last resort: the root layout itself failed, so this draws the lot. */
export default function GlobalError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className={publicFonts}>
      <body>
        <SorryPage reset={reset} />
      </body>
    </html>
  );
}
