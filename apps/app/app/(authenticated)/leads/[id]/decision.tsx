'use client';

import { convertLeadToDeal } from '@/app/actions/leads/convert';
import {
  type ScoutAsk,
  type ScoutStatus,
  askHref,
  homeHref,
} from '@/lib/scout-ask';
import type { Around } from '@/lib/scout-queries';
import type { OutsideLink } from '@/lib/scout-words';
import { firstLine } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, createContext, useContext, useState } from 'react';
import { openPage } from '../../components/layers';
import { nextPage } from '../../components/look-again';
import { MoreButton, type MoreItem } from '../../components/more-button';
import { tell } from '../../components/notice';
import { NoticeSpot } from '../../components/notice-spot';
import { useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { decide } from '../components/decide';
import { type Choice, NEXT, TAGS } from '../components/home-card';

/**
 * What we are doing with this home. The buttons are beside the page on a
 * computer, and where the tab bar would be on a phone, so they never scroll
 * away. "Watch" and "Pass" are done with it for now, so they go on to the
 * next home in the list it was opened from: a list can be worked through
 * without going back to it each time. "Shortlist" stays, to find out more,
 * unless they are going through them one at a time.
 */

type Home = {
  id: string;
  address: string;
  status: ScoutStatus;
  /** Its card, once it is in the Pipeline. */
  dealId: string | null;
  link: OutsideLink | null;
};

type Deciding = {
  home: Home;
  /** Where it is now, which may be ahead of the database. */
  at: ScoutStatus;
  busy: boolean;
  pick: (to: Choice['to']) => void;
};

const DecidingContext = createContext<Deciding | null>(null);

const useDeciding = (): Deciding => {
  const deciding = useContext(DecidingContext);
  if (!deciding) {
    throw new Error('This has to be inside <DecideOn>.');
  }
  return deciding;
};

const MOVES_ON = new Set<Choice['to']>(['watching', 'passed']);

export function DecideOn({
  home,
  ask,
  after,
  children,
}: {
  home: Home;
  /** The list it was opened from. */
  ask: ScoutAsk;
  /** The next one in it. */
  after: string | null;
  children: ReactNode;
}) {
  const { busy, save } = useSave();
  const [leaving, setLeaving] = useState(false);
  const [shown, setShown] = useState<ScoutStatus | null>(null);
  const at = shown ?? home.status;

  const moveIn = () =>
    save(() => convertLeadToDeal(home.id), {
      say: null,
      after: ({ id }) => {
        setShown('converted');
        openPage(`/deals/${id}`);
        tell(`${firstLine(home.address)} is in the Pipeline.`);
      },
    });

  const comeBack = () => {
    if (window.location.pathname.startsWith('/leads')) {
      openPage(homeHref(home.id, ask), { instead: true });
    }
  };

  const pick = async (to: Choice['to']) => {
    if (to === 'converted') {
      moveIn();
      return;
    }
    const movesOn = MOVES_ON.has(to) || (ask.one && to !== 'new');
    // With no internet it is not saved, and there is nowhere to go.
    const goes = movesOn && navigator.onLine;
    if (goes && after) {
      setLeaving(true);
      openPage(homeHref(after, ask), { instead: true });
      await nextPage();
    }
    const saved = decide(
      { id: home.id, status: at, name: firstLine(home.address) },
      to,
      setShown,
      undefined,
      movesOn ? comeBack : undefined
    );
    // The list waits for the save, so it comes up without this one on it.
    if (goes && !after) {
      openPage(askHref(ask), { instead: true });
    }
    await saved;
    setLeaving(false);
  };

  return (
    <DecidingContext.Provider value={{ home, at, busy: busy || leaving, pick }}>
      {children}
    </DecidingContext.Provider>
  );
}

/** "On your shortlist", after the postcode. */
export function Standing() {
  const { at } = useDeciding();
  const words = TAGS[at];
  return words ? (
    <span className="ml-2 inline-block rounded-lg bg-accent px-2 py-0.5 font-medium text-accent-foreground text-sm">
      {words}
    </span>
  ) : null;
}

function Buttons({ stacked }: { stacked: boolean }) {
  const { home, at, busy, pick } = useDeciding();
  const { buttons: all, main, more } = NEXT[at];
  // "Move to Pipeline" is long, so on a phone the middle one makes room.
  const tucked = !stacked && main && all.length > 2 ? all.slice(1, -1) : [];
  const buttons = all.filter((c) => !tucked.includes(c));
  const items: MoreItem[] = [
    ...[...tucked, ...more].map((c) => ({
      icon: c.icon,
      title: c.title,
      onPick: () => pick(c.to),
    })),
    ...(home.link
      ? [
          {
            icon: ExternalLinkIcon,
            title: `Open ${home.link.title}`,
            href: home.link.href,
            onPick: () => undefined,
          },
        ]
      : []),
  ];
  if (at === 'converted') {
    return home.dealId ? (
      <Link
        href={`/deals/${home.dealId}`}
        className={cn(buttonStyle(true), 'w-full')}
      >
        Open in Pipeline
      </Link>
    ) : null;
  }
  return (
    <div
      inert={busy}
      aria-busy={busy || undefined}
      className={cn(
        'flex flex-1 flex-wrap items-center gap-2 transition-opacity',
        busy && 'opacity-60'
      )}
    >
      {buttons.map((c) => (
        <button
          key={c.to}
          type="button"
          onClick={() => pick(c.to)}
          className={cn(
            buttonStyle(c.to === (main ?? 'shortlisted')),
            stacked && c.to === (main ?? 'shortlisted') && 'basis-full',
            !stacked && 'min-h-[min(3rem,14vw)]'
          )}
        >
          <c.icon
            aria-hidden
            className={cn(
              'size-[1.125rem] shrink-0',
              !stacked && 'max-[389px]:hidden'
            )}
          />
          {c.title}
        </button>
      ))}
      {items.length > 0 && (
        <MoreButton
          label={`More for ${home.address}`}
          title={home.address}
          items={items}
          className={stacked ? 'border bg-background' : undefined}
        />
      )}
    </div>
  );
}

/** Beside the page, where there is room. */
export const DecideHere = ({ className }: { className?: string }) => (
  <div className={className}>
    <Buttons stacked />
  </div>
);

/** Along the bottom of a phone, in place of the tab bar. */
export function DecideBar() {
  const { at, home } = useDeciding();
  if (at === 'converted' && !home.dealId) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label="What to do with this home"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-background/95 px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-lg md:hidden"
    >
      <Buttons stacked={false} />
      <NoticeSpot className="absolute inset-x-3 bottom-full mb-3" />
    </div>
  );
}

function Step({
  icon: Icon,
  label,
  href,
  fetchAll,
}: {
  icon: LucideIcon;
  label: string;
  href: string | null;
  /** Have it ready: this is the way most people go. */
  fetchAll?: boolean;
}) {
  const look = 'flex size-[44px] items-center justify-center rounded-xl';
  return href ? (
    <Link
      href={href}
      // Back is for the list, however many homes were looked at on the way.
      replace
      prefetch={fetchAll || undefined}
      aria-label={label}
      data-press
      data-again
      className={cn(look, 'text-foreground hover:bg-accent')}
    >
      <Icon aria-hidden className="size-[24px]" />
    </Link>
  ) : (
    <span aria-hidden className={cn(look, 'opacity-25')}>
      <Icon className="size-[24px]" />
    </span>
  );
}

/** On to the next home, or back to the last one, without the list between. */
export function Steps({ around, ask }: { around: Around; ask: ScoutAsk }) {
  const to = (id: string | null) => id && homeHref(id, ask);
  // A save empties what was fetched ahead. Read again, it is asked for again.
  const [read, setRead] = useState({ around, times: 0 });
  if (read.around !== around) {
    setRead({ around, times: read.times + 1 });
  }
  return (
    <div className="flex items-center">
      <span
        className={cn(
          'px-1 text-muted-foreground text-sm tabular-nums',
          ask.one ? 'max-[359px]:hidden' : 'hidden sm:block'
        )}
      >
        {/* An answer takes a home off the list, so a place in it would never
            move on. What is left does. */}
        {ask.one
          ? `${around.total - around.place + 1} to go`
          : `${around.place} of ${around.total}`}
      </span>
      <Step
        icon={ChevronLeftIcon}
        label="The one before"
        href={to(around.before)}
      />
      <Step
        key={read.times}
        icon={ChevronRightIcon}
        label="The next one"
        href={to(around.after)}
        fetchAll
      />
    </div>
  );
}
