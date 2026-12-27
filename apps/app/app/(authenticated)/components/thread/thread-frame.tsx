import type { ThreadDay } from '@/lib/seller-thread-items';
import { TODAY } from '@/lib/uk-time';
import { cn } from '@repo/design-system/lib/utils';
import type { ReactNode } from 'react';
import { DidNotLoad } from '../did-not-load';
import { NoticeSpot } from '../notice-spot';
import { FULL_HEIGHT } from './full-height';
import { OutgoingMessages, type Sending } from './outgoing';
import { ThreadView } from './thread-view';

/**
 * The page every conversation shares: who it is at the top, what was said,
 * and the box to type in at the bottom. A seller, somebody else's email and
 * an unknown number all look and work the same.
 *
 * It is as tall as the screen and only the middle moves. That middle is
 * turned upside down (`flex-col-reverse` round one child), so the browser
 * itself opens it at the newest message, and keeps it there when the keyboard
 * comes up or a message lands. Doing it with a script showed the oldest
 * message for a moment first, every time.
 *
 * `beside`: it stands next to a seller's details, in a space of its own, and
 * the page already has their name over both.
 */

export function ThreadFrame({
  bar,
  intro,
  days,
  sending,
  after,
  complete = true,
  beside = false,
  children,
}: {
  /** Who it is: a PersonBar. */
  bar?: ReactNode;
  /** Shown above the first message. */
  intro?: ReactNode;
  days: ThreadDay[];
  /** For our messages still on their way: they go after the last one. */
  sending: Sending;
  /** What to do now, under the newest message, where the page opens. */
  after?: ReactNode;
  complete?: boolean;
  beside?: boolean;
  /** The box to type in. */
  children: ReactNode;
}) {
  return (
    <div
      data-thread={sending.path}
      className={cn('flex min-h-0 flex-col', beside ? 'flex-1' : FULL_HEIGHT)}
    >
      {bar}
      {/* The box to type in is at the bottom, and Call at the top. */}
      <div className="relative z-20">
        <NoticeSpot className="absolute inset-x-3 top-2 mx-auto max-w-[26rem]" />
      </div>
      <div
        data-thread-scroll
        className={cn(
          'flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain',
          // The window's own bar is right next to it.
          beside && 'scrollbar-quiet'
        )}
      >
        <div className="mx-auto w-full max-w-2xl px-4 pt-4 pb-4 md:px-6">
          {!complete && (
            <DidNotLoad>
              Some messages did not load, so this may not be all of them.
            </DidNotLoad>
          )}
          {intro && <div className="mb-5">{intro}</div>}
          <ThreadView days={days} path={sending.path} />
          <OutgoingMessages
            {...sending}
            today={days.at(-1)?.title === TODAY}
            empty={days.length === 0}
          />
          {after && <div className="mt-6 flex flex-col gap-3">{after}</div>}
        </div>
      </div>
      {children}
    </div>
  );
}
