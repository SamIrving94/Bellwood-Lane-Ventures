'use client';

import { useEffect } from 'react';

/**
 * A double tap is one tap. Things here leave as you tap them and the next one
 * takes their place, so the second half landed on that: two auction lots
 * passed on, or somebody's messages opened behind a question. When what was
 * tapped is no longer under the finger, the second half does nothing.
 *
 * On the same button it still counts, so a switch can be tapped back at once.
 * An arrow to the next one is a new arrow on each page: `data-again` on it says
 * that it is there to be tapped fast.
 */

/** As long as a phone waits to see whether one tap is becoming two. */
const DOUBLE_MS = 350;
/** Sooner than a finger can be: a label pressing the box it belongs to. */
const BY_ITSELF_MS = 30;
/** A thumb does not come down twice on the very same spot. */
const NEAR_PX = 32;

const CONTROL =
  'a, button, input, label, select, summary, textarea, [role="option"], [role="menuitem"]';

type Tap = { at: number; x: number; y: number; on: Element | null };

let last: Tap | null = null;

/** The second half of a double tap, on something that was not there before. */
function isLeftOver(tap: Tap, before: Tap): boolean {
  return (
    before.on !== null &&
    before.on !== tap.on &&
    !tap.on?.hasAttribute('data-again') &&
    tap.at - before.at < DOUBLE_MS &&
    Math.hypot(tap.x - before.x, tap.y - before.y) < NEAR_PX
  );
}

function onClick(e: MouseEvent) {
  const at = performance.now();
  // The keyboard and our own code press things too. Those have no place.
  if (e.detail === 0 || (last && at - last.at < BY_ITSELF_MS)) {
    return;
  }
  const on = e.target instanceof Element ? e.target.closest(CONTROL) : null;
  const tap = { at, x: e.clientX, y: e.clientY, on };
  if (last && isLeftOver(tap, last)) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  last = tap;
}

/** Drawn once, before anything else that listens for a tap. */
export function DoubleTap() {
  useEffect(() => {
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
