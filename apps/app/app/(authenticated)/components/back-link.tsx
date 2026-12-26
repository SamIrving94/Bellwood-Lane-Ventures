'use client';

import { cn } from '@repo/design-system/lib/utils';
import { ChevronLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLayoutEffect, useState } from 'react';
import { type WayBack, wayBack } from './came-from';
import { lastPage } from './look-again';

/** The browser's own list of where they have been, in browsers that have it. */
type Navigation = {
  currentEntry: { index: number } | null;
  entries: () => { url: string | null }[];
};

const pathOf = (url: string) => new URL(url, window.location.href).pathname;

/** The page that Back would open, in browsers that can say. */
function entryBefore(): string | null {
  const { navigation } = window as { navigation?: Navigation };
  const index = navigation?.currentEntry?.index ?? 0;
  const url = index > 0 ? navigation?.entries()[index - 1]?.url : null;
  return url ? pathOf(url) : null;
}

const pageBefore = () => ('navigation' in window ? entryBefore() : lastPage());

/**
 * "‹ Scout". When that is where they came from it goes back there, to the same
 * place on it with the same search. Else it opens it.
 */
export function BackLink({
  to,
  className,
}: {
  /** The page this one belongs to. */
  to: WayBack;
  className?: string;
}) {
  const router = useRouter();
  const here = usePathname();
  const [before, setBefore] = useState<string | null>(null);
  // Before it is drawn, so its words never change under their eyes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page can have another one before it
  useLayoutEffect(() => setBefore(entryBefore()), [here]);
  const { title, url } = wayBack(to, { here, before });
  return (
    <Link
      href={url}
      aria-label={`Back to ${title}`}
      onClick={(e) => {
        const plain = !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
        if (plain && pageBefore() === pathOf(url)) {
          e.preventDefault();
          router.back();
        }
      }}
      className={cn(
        // With no room for both, its words drop to a second line that is cut
        // off, and the arrow stays.
        'flex h-[44px] min-w-[36px] flex-wrap content-start gap-x-0.5 overflow-hidden rounded-lg pr-2 pl-1 text-base text-link *:flex *:h-[44px] *:items-center hover:bg-accent',
        className
      )}
    >
      <span>
        <ChevronLeftIcon aria-hidden className="size-[24px]" />
      </span>
      <span className="whitespace-nowrap">{title}</span>
    </Link>
  );
}
