'use client';

import { latestWhatsNew } from '@/lib/whats-new';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Rich } from '../changelog/components/rich-text';
import { PopUp } from './pop-up';
import { buttonStyle } from './seller/button-style';

/**
 * The newest thing we made, once, the first time each of us opens the app
 * after it goes live (app/api/whats-new). What this phone has seen is kept on
 * it too, so most days nothing is asked.
 *
 * To announce the next one: add an entry to lib/whats-new.ts.
 */

const SEEN_KEY = 'bellwood.whats-new.seen';
/** The page first, then this: a moment, not a roadblock. */
const WAIT_MS = 700;

// The brand's own colours. Worked out from the index, so it is the same
// throw every time and nothing jumps when React takes over.
const COLOURS = ['bg-link', 'bg-wax', 'bg-foreground', 'bg-warn', 'bg-info'];
const CONFETTI = Array.from({ length: 26 }, (_, i) => ({
  id: `piece-${i}`,
  colour: COLOURS[i % COLOURS.length],
  style: {
    left: `${(i * 37) % 100}%`,
    width: 6 + ((i * 13) % 5),
    height: 10 + ((i * 7) % 6),
    animationDelay: `${((i * 53) % 90) / 100}s`,
    animationDuration: `${2 + ((i * 29) % 120) / 100}s`,
  },
}));

/** Asks, or tells, the server. Null when it could not say. */
const ask = async (about: {
  id: string;
  here: string | null;
  seen: boolean;
}): Promise<boolean | null> => {
  try {
    const res = await fetch('/api/whats-new', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(about),
      keepalive: true,
    });
    return res.ok ? (await res.json()).show : null;
  } catch {
    // No signal. It asks again the next time the app opens.
    return null;
  }
};

const remember = (id: string) => {
  try {
    window.localStorage.setItem(SEEN_KEY, id);
  } catch {
    // It asks once more next time. Harmless.
  }
};

export function WhatsNewPopup() {
  const entry = latestWhatsNew();
  const id = entry?.id ?? null;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!id) {
      return;
    }
    let here: string | null = id;
    try {
      here = window.localStorage.getItem(SEEN_KEY);
    } catch {
      // Storage is blocked, so it would show every time: never nag.
    }
    if (here === id) {
      return;
    }
    let gone = false;
    const wait = setTimeout(async () => {
      const show = await ask({ id, here, seen: false });
      if (show === false) {
        remember(id);
      }
      // Never on top of a question somebody is in the middle of.
      if (show && !gone && !document.querySelector('[role$="dialog"]')) {
        setOpen(true);
      }
    }, WAIT_MS);
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [id]);

  if (!entry) {
    return null;
  }
  const close = () => {
    remember(entry.id);
    ask({ id: entry.id, here: entry.id, seen: true });
    setOpen(false);
  };
  const guide = `/changelog/${entry.id}`;
  // "Open Home" is no use to somebody who is looking at it.
  const place = entry.cta && entry.cta.href !== pathname ? entry.cta : null;

  return (
    <>
      {open && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[60] overflow-hidden motion-reduce:hidden"
        >
          {CONFETTI.map((c) => (
            <span
              key={c.id}
              style={c.style}
              className={`absolute top-0 block animate-[confetti_2s_linear_both] rounded-[2px] ${c.colour}`}
            />
          ))}
        </div>
      )}
      <PopUp
        open={open}
        onClose={close}
        title={`${entry.title} ${entry.emoji}`}
        hint={entry.intro}
        footer={
          <>
            <Link
              href={place?.href ?? guide}
              onClick={close}
              className={buttonStyle(true)}
            >
              {place?.label ?? 'Show me how it works'}
            </Link>
            <button
              type="button"
              onClick={close}
              className={buttonStyle(false)}
            >
              {place ? 'Maybe later' : 'Got it'}
            </button>
          </>
        }
      >
        <ul className="flex flex-col gap-3.5">
          {entry.bullets.map((b) => (
            <li key={b.text} className="flex gap-3 text-base">
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card text-lg shadow-xs"
              >
                {b.emoji}
              </span>
              <span className="pt-1">
                <Rich text={b.text} />
              </span>
            </li>
          ))}
        </ul>
        {place && (
          <Link
            href={guide}
            onClick={close}
            className="-my-2 mx-auto flex min-h-11 items-center px-3 font-medium text-base text-link hover:underline"
          >
            Show me how it works
          </Link>
        )}
      </PopUp>
    </>
  );
}
