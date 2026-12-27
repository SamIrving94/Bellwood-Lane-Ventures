'use client';

import { SorryPage } from '@/components/sorry-page';
import { useEffect } from 'react';

export default function PageError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <SorryPage reset={reset} />;
}
