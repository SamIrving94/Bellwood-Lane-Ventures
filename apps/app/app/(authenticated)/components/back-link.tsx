'use client';

import { cn } from '@repo/design-system/lib/utils';
import { ChevronLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { lastPage } from './look-again';

/** The browser's own list of where they have been, in browsers that have it. */
type Navigation = {
  currentEntry: { index: number } | null;
  entries: () => { url: string | null }[];
};

const pathOf = (url: string) => new URL(url, window.location.href).pathname;

/** The page that Back would open. Null when that is somebody else's page. */
function pageBefore(): string | null {
  const { navigation } = window as { navigation?: Navigation };
  if (!navigation?.currentEntry) {
    return lastPage();
  }
  const { index } = navigation.currentEntry;
  const url = index > 0 ? navigation.entries()[index - 1]?.url : null;
  return url ? pathOf(url) : null;
}

/**
 * "‹ Scout". When that is where they came from it goes back there, to the same
 * place on it with the same search. Else it opens it.
 */
export function BackLink({
  to,
  className,
}: {
  to: { title: string; url: string };
  className?: string;
}) {
  const router = useRouter();
  return (
    <Link
      href={to.url}
      aria-label={`Back to ${to.title}`}
      onClick={(e) => {
        const plain = !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
        if (plain && pageBefore() === pathOf(to.url)) {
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
      <span className="whitespace-nowrap">{to.title}</span>
    </Link>
  );
}
