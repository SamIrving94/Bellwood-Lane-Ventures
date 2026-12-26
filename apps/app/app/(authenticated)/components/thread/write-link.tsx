'use client';

import { threadPath } from '@/lib/seller-people';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import type { Way } from './drafts';
import { writeTo } from './write-to';

/**
 * From a seller's details to the box you write to them in, set to Email or
 * Text. The box is beside it on a computer, and on their other half on a
 * phone. `replace`, like the tabs, so Back still leaves the seller.
 */
export function WriteLink({
  dealId,
  way,
  ...link
}: { dealId: string; way: Way } & Omit<ComponentProps<typeof Link>, 'href'>) {
  const path = threadPath(dealId);
  return (
    <Link
      {...link}
      href={path}
      replace
      onClick={(e) => {
        if (writeTo(path, way)) {
          e.preventDefault();
        }
      }}
    />
  );
}
