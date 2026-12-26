'use client';

import { detailsPath, threadPath } from '@/lib/seller-people';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { remember } from './remember';

/** A link to a seller. Their page opens with their name already on it. */
export function SellerLink({
  dealId,
  name,
  tab = 'messages',
  onClick,
  ...link
}: {
  dealId: string;
  name: string;
  tab?: 'messages' | 'details';
} & Omit<ComponentProps<typeof Link>, 'href'>) {
  return (
    <Link
      {...link}
      href={tab === 'details' ? detailsPath(dealId) : threadPath(dealId)}
      onClick={(e) => {
        remember(dealId, { name });
        onClick?.(e);
      }}
    />
  );
}
