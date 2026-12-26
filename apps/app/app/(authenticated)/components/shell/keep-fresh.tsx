'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Component, useCallback, useEffect, useRef } from 'react';
import { howManyLayers } from '../layers';
import { useLookAgain } from '../look-again';
import { tell } from '../notice';
import { freshPass } from '../pass';
import { sellerOnScreen } from '../seller/on-screen';
import { useFrame } from './frame';
import {
  type Watch,
  type Why,
  inUse,
  isChat,
  isNews,
  isOld,
  isShared,
  isStill,
  mayAsk,
} from './fresh-rules';

/**
 * Keeps a page two people share up to date while somebody is using it.
 *
 * It asks a small question ("has anything changed?") every half a minute, and
 * at once when the app comes back to the front, after a phone call. Only when
 * something has is the page read again, and not under a finger. If the other
 * one of us did something to the very seller they have open, that is said.
 *
 * Until 26 Dec 2026 a list only changed when you touched it. Ant could ring
 * somebody Sam had just rung.
 */

type Answer = {
  stamp: string;
  said: { id: string; words: string } | null;
};

const LONGEST_MS = 8000;
const LOOK_AT_THE_CLOCK_MS = 5000;
const IS_IT_STILL_MS = 250;
/** A tap is written down a moment before it is saved. */
const SLACK_MS = 60_000;

async function askServer(agoMs: number): Promise<Answer | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), LONGEST_MS);
  try {
    await freshPass();
    const answer = await fetch('/api/fresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seller: sellerOnScreen(),
        agoMs: agoMs + SLACK_MS,
      }),
      signal: stop.signal,
    });
    return answer.ok ? await answer.json() : null;
  } catch {
    // No signal, or signed out. The next one may do better.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Told once, whichever page they were on. */
const told = new Set<string>();

const canSee = () => document.visibilityState === 'visible' && navigator.onLine;

/** Anything they do to the page, also in the part of it that scrolls. */
const SIGNS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'keydown',
  'wheel',
  'scroll',
] as const;
const QUIETLY = { capture: true, passive: true } as const;
/** These two also happen by themselves, or without meaning anything. */
const BY_THE_WAY = new Set(['scroll', 'pointermove']);

export function KeepFresh({
  read,
}: {
  /** The mark this was drawn with. A new object: the server has read it all. */
  read: { stamp: string | null };
}) {
  const path = usePathname();
  const inChat = useSearchParams().get('chat') === '1';
  const lookAgain = useLookAgain();
  const watch = useRef<Watch>({
    drawn: read.stamp,
    drawnAt: 0,
    askedAt: 0,
    usedAt: 0,
    lookedFor: null,
    lookedAt: 0,
  });
  const movedAt = useRef(0);
  const touchedAt = useRef(0);
  const heardAt = useRef(0);
  const asking = useRef(false);
  const turn = useRef(0);
  const waiting = useRef<ReturnType<typeof setInterval>>(undefined);
  /** The page is being read again because of us, not because of a save. */
  const byItself = useRef(false);

  useEffect(() => {
    const now = Date.now();
    watch.current.drawn = read.stamp;
    watch.current.drawnAt = now;
    heardAt.current ||= now;
    watch.current.usedAt ||= now;
    watch.current.askedAt ||= now;
  }, [read]);

  const lookWhenStill = useCallback(
    (stamp: string | null) => {
      clearInterval(waiting.current);
      waiting.current = setInterval(() => {
        const now = Date.now();
        if (!canSee()) {
          // They have put it away. It asks again when they are back.
          clearInterval(waiting.current);
          return;
        }
        if (
          isStill(movedAt.current, now) &&
          howManyLayers() === 0 &&
          document.documentElement.dataset.dragging === undefined
        ) {
          clearInterval(waiting.current);
          watch.current.lookedFor = stamp;
          watch.current.lookedAt = now;
          byItself.current = true;
          lookAgain();
        }
      }, IS_IT_STILL_MS);
    },
    [lookAgain]
  );

  const shared = isShared(path) && !inChat;
  const chat = isChat(path, useFrame().both);
  const ask = useCallback(
    async (why: Why) => {
      const w = watch.current;
      const now = Date.now();
      // One that was out when the phone was locked is never answered.
      const oneIsOut = asking.current && why !== 'back';
      if (!(shared && canSee()) || oneIsOut || !mayAsk(why, w, now, chat)) {
        return;
      }
      turn.current += 1;
      const mine = turn.current;
      asking.current = true;
      w.askedAt = now;
      const answer = await askServer(now - heardAt.current);
      if (mine !== turn.current) {
        return;
      }
      asking.current = false;
      if (!answer) {
        return;
      }
      heardAt.current = now;
      const { stamp, said } = answer;
      if (said && !told.has(said.id)) {
        told.add(said.id);
        tell(said.words, { as: 'news' });
      }
      // Read again since we asked: the answer may be about the page before.
      if (w.drawnAt < now && isNews(stamp, w, now)) {
        lookWhenStill(stamp);
      }
    },
    // Another page is another reason to ask, whether or not it is a chat.
    [lookWhenStill, chat, shared, path]
  );

  useEffect(() => {
    ask('page');
    const back = () => {
      if (document.visibilityState === 'visible') {
        watch.current.usedAt = Date.now();
        ask('back');
      }
    };
    const used = (e: Event) => {
      const now = Date.now();
      const away = !inUse(watch.current, now);
      watch.current.usedAt = now;
      movedAt.current = now;
      if (!BY_THE_WAY.has(e.type)) {
        touchedAt.current = now;
      }
      if (away) {
        ask('back');
      }
    };
    const timer = setInterval(() => {
      ask('time');
      const w = watch.current;
      if (shared && canSee() && isOld(w, Date.now())) {
        lookWhenStill(w.drawn);
      }
    }, LOOK_AT_THE_CLOCK_MS);
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    for (const sign of SIGNS) {
      window.addEventListener(sign, used, QUIETLY);
    }
    return () => {
      clearInterval(timer);
      clearInterval(waiting.current);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('focus', back);
      for (const sign of SIGNS) {
        window.removeEventListener(sign, used, QUIETLY);
      }
    };
  }, [ask, lookWhenStill, shared]);

  return <HoldStill read={read} byItself={byItself} touchedAt={touchedAt} />;
}

type Held = { on: Element; top: number };

/** Clear of the bar at the top, and in the middle of the page's column. */
const UNDER_THE_BAR_PX = 120;
/** Longer than a row takes to open or close (fold.tsx). */
const MOVING_MS = 320;

/** The open seller where there is one, else what is at the top of the page. */
function whatTheyRead(): Held | null {
  const open = document.querySelector('[data-seller][data-open]');
  const box = open?.getBoundingClientRect();
  const inSight = box && box.bottom > 0 && box.top < window.innerHeight;
  const main = document.getElementById('main')?.getBoundingClientRect();
  const on =
    (inSight && open) ||
    document
      .elementFromPoint(
        (main?.left ?? 0) + (main?.width ?? 0) / 2,
        UNDER_THE_BAR_PX
      )
      ?.closest('li, article, section');
  return on ? { on, top: on.getBoundingClientRect().top } : null;
}

/**
 * A page that changes by itself must not move what they are reading. When
 * something comes or goes above it, the page scrolls by as much.
 *
 * A class because only those are asked just before the page changes.
 */
class HoldStill extends Component<{
  read: object;
  byItself: { current: boolean };
  touchedAt: { current: number };
}> {
  getSnapshotBeforeUpdate(before: { read: object }): Held | null {
    const { read, byItself } = this.props;
    if (before.read === read) {
      return null;
    }
    const ours = byItself.current;
    byItself.current = false;
    // At the very top what is new should come into view.
    return ours && window.scrollY > 0 ? whatTheyRead() : null;
  }

  componentDidUpdate(_props: unknown, _state: unknown, held: Held | null) {
    if (!held) {
      return;
    }
    const { on, top } = held;
    const { touchedAt } = this.props;
    const from = Date.now();
    const step = () => {
      // It has gone, or they have started to do something: theirs again.
      if (
        !on.isConnected ||
        on.closest('[inert]') ||
        touchedAt.current > from
      ) {
        return;
      }
      const moved = on.getBoundingClientRect().top - top;
      if (Math.abs(moved) > 0.5) {
        window.scrollBy({ top: moved, behavior: 'instant' });
      }
      if (Date.now() < from + MOVING_MS) {
        requestAnimationFrame(step);
      }
    };
    step();
  }

  render() {
    return null;
  }
}
