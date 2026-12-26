'use client';

import { together } from '@/lib/words';
import { cn } from '@repo/design-system/lib/utils';
import { CircleAlertIcon, XIcon } from 'lucide-react';
import {
  type PointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { isCalm } from '../calm';
import { useLayers } from '../layers';
import {
  type Notice,
  noNotices,
  noticesNow,
  onScreen,
  putAway,
  runClock,
  watchNotices,
} from '../notice';
import { useNoticeSpot } from '../notice-spot';
import { isTyping } from '../typing';

/**
 * What is being said (notice.ts), shown where it covers nothing
 * (notice-spot.tsx). Drawn once, for every page.
 *
 * It waits while it is being read: under a mouse, with the keyboard on it, or
 * while the app is out of sight. A swipe puts it away, and Ctrl/Cmd+Z presses
 * its Undo.
 */
export function Notices() {
  const all = useSyncExternalStore(watchNotices, noticesNow, noNotices);
  const layers = useLayers();
  const shown = onScreen(all);

  // They have moved on to a question. What was said before it is over.
  useEffect(() => {
    const { said } = noticesNow();
    if (said && said.over < layers) {
      putAway(said);
    }
  }, [layers]);

  return (
    <>
      {/* Read out from here, so moving one on the screen is not read again. */}
      <div aria-live="polite" className="sr-only">
        {shown
          .filter((n) => n.kind !== 'bad')
          .map((n) => (
            <p key={n.id}>
              {n.words} {n.hint}
            </p>
          ))}
      </div>
      <div aria-live="assertive" className="sr-only">
        {all.bad && <p key={all.bad.id}>{all.bad.words}</p>}
      </div>
      {shown.length > 0 && <Stack notices={shown} layers={layers} />}
    </>
  );
}

const onSight = (tell: () => void) => {
  document.addEventListener('visibilitychange', tell);
  return () => document.removeEventListener('visibilitychange', tell);
};
const inSight = () => document.visibilityState === 'visible';

/** What had the keyboard before Alt+T, to give it back. */
let cameFrom: Element | null = null;

function press(notice: Notice) {
  putAway(notice);
  notice.action?.onClick();
  if (cameFrom instanceof HTMLElement) {
    cameFrom.focus({ preventScroll: true });
  }
  cameFrom = null;
}

function Stack({ notices, layers }: { notices: Notice[]; layers: number }) {
  const spot = useNoticeSpot();
  const seen = useSyncExternalStore(onSight, inSight, () => true);
  const [held, setHeld] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  // Under an open pop-up they wait, unless it has a place for them.
  const up = notices.filter(
    (n) => n.over >= layers && (layers === 0 || spot?.level === 'pop-up')
  );
  useKeys(up, list);

  if (!spot || up.length === 0) {
    return null;
  }
  return createPortal(
    <ol
      ref={list}
      aria-label="Notices"
      onPointerEnter={(e) => setHeld(e.pointerType === 'mouse')}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="flex flex-col items-center gap-2 md:items-start"
    >
      {up.map((n) => (
        <One key={n.id} notice={n} held={held || !seen} />
      ))}
    </ol>,
    spot.el
  );
}

/** Undo from the keyboard, and the way to a notice and past it. */
function useKeys(up: Notice[], list: RefObject<HTMLOListElement | null>) {
  useEffect(() => {
    const last = up.filter((n) => !n.going).at(-1);
    const onKey = (e: KeyboardEvent) => {
      if (!last || isTyping(e.target)) {
        return;
      }
      const undo =
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === 'z' &&
        last.action?.label === 'Undo';
      if (undo) {
        e.preventDefault();
        press(last);
      } else if (e.altKey && e.code === 'KeyT') {
        e.preventDefault();
        cameFrom = document.activeElement;
        list.current?.querySelector('button')?.focus();
      } else if (e.key === 'Escape' && !e.defaultPrevented) {
        putAway(last);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [up, list]);
}

const ARRIVE_MS = 240;
const LEAVE_MS = 160;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** `gap-2` between two of them. */
const GAP_PX = 8;

/** Comes and goes. The other one makes room, and closes up, as it does. */
function useComeAndGo(box: RefObject<HTMLLIElement | null>, going: boolean) {
  useLayoutEffect(() => {
    const el = box.current;
    const still = isCalm();
    if (!el || (still && !going)) {
      return;
    }
    const away = {
      opacity: 0,
      marginTop: `${-el.offsetHeight - GAP_PX}px`,
    };
    if (going) {
      el.animate(away, { duration: still ? 0 : LEAVE_MS, fill: 'forwards' });
    } else {
      el.animate([away, {}], { duration: ARRIVE_MS, easing: EASE });
    }
  }, [box, going]);
}

const SWIPE_PX = 72;
/** Pixels a millisecond. */
const FLICK = 0.4;
/** Less than this is a tap with an unsteady finger. */
const MOVED_PX = 8;

/** Follows a finger sideways, then goes that way or springs back. */
function useSwipe(box: RefObject<HTMLLIElement | null>, onAway: () => void) {
  const from = useRef<{ x: number; at: number; moved: boolean } | null>(null);
  const by = (px: number, spring: boolean) => {
    const el = box.current;
    if (el) {
      el.style.transition = spring ? 'translate 180ms ease-out' : 'none';
      el.style.translate = px === 0 ? '' : `${px}px 0`;
    }
  };
  const end = (e: PointerEvent) => {
    const start = from.current;
    from.current = null;
    if (!start?.moved) {
      return;
    }
    const px = e.clientX - start.x;
    const speed = Math.abs(px) / Math.max(1, performance.now() - start.at);
    if (e.type === 'pointerup' && (Math.abs(px) > SWIPE_PX || speed > FLICK)) {
      by(Math.sign(px) * window.innerWidth, true);
      onAway();
    } else {
      by(0, true);
    }
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        from.current = { x: e.clientX, at: performance.now(), moved: false };
      }
    },
    onPointerMove: (e: PointerEvent) => {
      const start = from.current;
      if (!start) {
        return;
      }
      const px = e.clientX - start.x;
      if (!start.moved && Math.abs(px) > MOVED_PX) {
        start.moved = true;
        // From here on it is no longer a tap on the button under it.
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      if (start.moved) {
        by(px, false);
      }
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}

function One({ notice, held }: { notice: Notice; held: boolean }) {
  const box = useRef<HTMLLIElement>(null);
  const { words, hint, action, kind, going } = notice;
  useEffect(() => (held ? undefined : runClock(notice)), [notice, held]);
  useComeAndGo(box, going);
  const swipe = useSwipe(box, () => putAway(notice));

  return (
    <li
      ref={box}
      data-notice={kind}
      {...swipe}
      // The keyboard stays where it was when this is clicked with a mouse.
      onMouseDown={(e) => e.preventDefault()}
      // The second half of a double tap lands here, and does nothing.
      onClickCapture={(e) => going && e.stopPropagation()}
      className={cn(
        'pointer-events-auto flex max-w-full touch-pan-y select-none flex-wrap items-center justify-end gap-x-2 rounded-2xl bg-notice py-1 pr-1.5 pl-4 text-notice-ink text-sm shadow-lg ring-1 ring-notice-line',
        action || kind === 'stays' ? 'w-full' : 'w-fit pr-4'
      )}
    >
      {kind === 'bad' && (
        <CircleAlertIcon
          aria-hidden
          className="size-5 shrink-0 text-notice-bad"
        />
      )}
      <div className="min-w-[min(100%,9rem)] flex-1 py-2.5 leading-snug [overflow-wrap:anywhere]">
        <p className="font-medium">{together(words)}</p>
        {hint && <p className="mt-0.5 opacity-80">{together(hint)}</p>}
      </div>
      {action && (
        <button
          type="button"
          onClick={() => press(notice)}
          className="min-h-11 shrink-0 rounded-xl px-3.5 font-semibold text-notice-link outline-notice-link hover:bg-current/10"
        >
          {action.label}
        </button>
      )}
      {kind === 'stays' && (
        <button
          type="button"
          aria-label="Put this away"
          onClick={() => putAway(notice)}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl opacity-80 outline-notice-link hover:bg-current/10 hover:opacity-100"
        >
          <XIcon aria-hidden className="size-5" />
        </button>
      )}
    </li>
  );
}
