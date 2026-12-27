'use client';

import { type SellerTab, detailsPath, threadPath } from '@/lib/seller-people';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { useFrame } from '../shell/frame';
import { remember } from './remember';

/**
 * A link to a seller. Their page opens with their name already on it. With
 * room for both halves a seller is one page; without, it opens on what was
 * said. The Inbox asks for the messages, to keep its list beside them.
 */
export function SellerLink({
  dealId,
  name,
  tab,
  onClick,
  ...link
}: {
  dealId: string;
  name: string;
  tab?: SellerTab;
} & Omit<ComponentProps<typeof Link>, 'href'>) {
  const { both } = useFrame();
  const half = tab ?? (both ? 'details' : 'messages');
  return (
    <Link
      {...link}
      href={half === 'details' ? detailsPath(dealId) : threadPath(dealId)}
      onClick={(e) => {
        remember(dealId, { name });
        onClick?.(e);
      }}
    />
  );
}
