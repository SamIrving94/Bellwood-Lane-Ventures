'use client';

import { latestWhatsNew } from '@/lib/whats-new';
import Link from 'next/link';
import { type ReactNode, useEffect, useState } from 'react';
import { PopUp } from './pop-up';
import { buttonStyle } from './seller/button-style';

/**
 * The newest thing we made, once, the first time the app is opened after it
 * goes live. What each phone has seen is kept on that phone.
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

export function WhatsNewPopup() {
  const entry = latestWhatsNew();
  const id = entry?.id ?? null;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!id) {
      return;
    }
    let seen: string | null = id;
    try {
      seen = window.localStorage.getItem(SEEN_KEY);
    } catch {
      // Storage is blocked, so it would show every time: never nag.
    }
    if (seen === id) {
      return;
    }
    const wait = setTimeout(() => {
      // Never on top of a question somebody is in the middle of.
      if (!document.querySelector('[role="dialog"]')) {
        setOpen(true);
      }
    }, WAIT_MS);
    return () => clearTimeout(wait);
  }, [id]);

  if (!entry) {
    return null;
  }
  const close = () => {
    try {
      window.localStorage.setItem(SEEN_KEY, entry.id);
    } catch {
      // It shows once more next time. Harmless.
    }
    setOpen(false);
  };
  const guide = `/changelog/${entry.id}`;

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
              href={entry.cta?.href ?? guide}
              onClick={close}
              className={buttonStyle(true)}
            >
              {entry.cta?.label ?? 'Show me how'}
            </Link>
            <button
              type="button"
              onClick={close}
              className={buttonStyle(false)}
            >
              Maybe later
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
              <span className="pt-1">{withBold(b.text)}</span>
            </li>
          ))}
        </ul>
        {entry.cta && (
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

const PAIR = /(\*\*[^*]+\*\*)/g;

/** Entries mark key words with **pairs** (lib/whats-new.ts). */
const withBold = (text: string): ReactNode[] =>
  text
    .split(PAIR)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={part} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      ) : (
        part
      )
    );
