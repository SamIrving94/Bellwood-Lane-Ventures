import type { ThreadDay } from '@/lib/seller-thread-items';
import { ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { DidNotLoad } from '../did-not-load';
import { BackButton } from './back-button';
import { FreshThread } from './fresh-thread';
import { ThreadView } from './thread-view';

/**
 * The page every conversation shares: who it is at the top, the messages,
 * and the box to type in at the bottom. A seller, somebody else's email and
 * an unknown number all look and work the same.
 */
export function ThreadFrame({
  name,
  under,
  href,
  action,
  strip,
  intro,
  days,
  after,
  complete = true,
  children,
}: {
  name: string;
  /** "Talking · 9 Mill Lane, CT1 2AB". */
  under: string | null;
  /** Their card, opened by tapping the name. */
  href?: string;
  /** The button beside the name: Call. */
  action?: ReactNode;
  /** What happens next. */
  strip?: ReactNode;
  /** Shown above the first message. */
  intro?: ReactNode;
  days: ThreadDay[];
  /** Shown under the newest message, where the page opens. */
  after?: ReactNode;
  complete?: boolean;
  /** The composer. */
  children: ReactNode;
}) {
  const who = (
    <>
      <h1 className="flex items-center gap-1 font-bold text-xl leading-tight">
        <span className="truncate">{name}</span>
        {href && (
          <ChevronRightIcon
            aria-hidden
            className="h-5 w-5 shrink-0 text-muted-foreground"
          />
        )}
      </h1>
      {under && (
        <p className="truncate text-[15px] text-muted-foreground">{under}</p>
      )}
    </>
  );
  return (
    <>
      <FreshThread />
      <header className="sticky top-0 z-20 border-b bg-background px-3 pt-2.5 pb-3 md:px-6">
        <div className="mx-auto w-full max-w-2xl">
          <div className="flex items-center gap-1">
            <BackButton />
            {href ? (
              <Link href={href} className="min-w-0 flex-1 py-1">
                {who}
              </Link>
            ) : (
              <div className="min-w-0 flex-1 py-1">{who}</div>
            )}
            {action && (
              <div className="ml-2 flex min-w-24 shrink-0">{action}</div>
            )}
          </div>
          {strip && (
            <div className="mt-2 flex items-center gap-3 rounded-xl bg-secondary py-1.5 pr-1.5 pl-4">
              {strip}
            </div>
          )}
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 md:px-6">
        {!complete && (
          <DidNotLoad>
            Some messages did not load, so this may not be all of them.
          </DidNotLoad>
        )}
        {intro}
        {days.length > 0 ? (
          <ThreadView days={days} />
        ) : (
          <p className="py-8 text-center text-base text-muted-foreground">
            Nothing yet. Say hello below.
          </p>
        )}
        {after}
      </div>
      {children}
    </>
  );
}
