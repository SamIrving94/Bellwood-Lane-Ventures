'use client';

import { useEffect, useState } from 'react';
import { MAIN_ACTION } from '../(authenticated)/components/shell/message-page';

/** The box comes from Clerk's own server. After this long it is not coming. */
const TOO_LONG = 12_000;

/**
 * What shows until Clerk's box is here: the heading it will have, in the
 * place it will have it. If the box never comes, this says so.
 */
export function Waiting({ title }: { title: string }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), TOO_LONG);
    return () => clearTimeout(timer);
  }, []);

  if (late) {
    return (
      <div role="alert">
        <h1 className="font-serif text-3xl">This did not load</h1>
        <p className="mt-2 text-base text-muted-foreground">
          The signal may be weak. Nothing is lost.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={`${MAIN_ACTION} mt-7 w-full`}
        >
          Try again
        </button>
      </div>
    );
  }
  return (
    <div>
      <h1 className="font-serif text-3xl">{title}</h1>
      <div aria-hidden className="mt-7 grid animate-late gap-4">
        <div className="h-12 animate-shimmer rounded-xl bg-muted" />
        <div className="h-12 animate-shimmer rounded-xl bg-muted" />
      </div>
      <p className="sr-only">Loading</p>
    </div>
  );
}
