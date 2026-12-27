'use client';

import { Button, LogoLockup } from '@/components/brand';
import { brand } from '@repo/brand';

/** A page broke. Says so, offers another go, and leaves a way to reach us. */
export function SorryPage({ reset }: { readonly reset: () => void }) {
  return (
    <main
      className="rail flex min-h-[80vh] flex-col justify-center py-16"
      id="main"
    >
      <LogoLockup href="/sell" />
      <h1 className="t-title mt-10">Sorry, this page did not load.</h1>
      <p className="t-body mt-4 max-w-[46ch]">
        The fault is ours, not yours. Try again, or email{' '}
        <a className="link" href={`mailto:${brand.email}`}>
          {brand.email}
        </a>{' '}
        and a person will answer.
      </p>
      <div className="mt-8">
        <Button arrow={false} onClick={reset} type="button">
          Try again
        </Button>
      </div>
    </main>
  );
}
