'use client';

import { cn } from '@repo/design-system/lib/utils';
import { useState } from 'react';

/**
 * The listing's own picture, straight from the estate agent. They take them
 * down without notice, so one that will not load leaves no gap or grey box.
 */
export function Photo({
  src,
  alt,
  className,
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  const [gone, setGone] = useState(false);
  if (!src || gone) {
    return null;
  }
  return (
    <img
      // It can fail before this code has run, and then nothing says so.
      ref={(el) => {
        if (el?.complete && el.naturalWidth === 0) {
          setGone(true);
        }
      }}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setGone(true)}
      className={cn('bg-muted object-cover', className)}
    />
  );
}
