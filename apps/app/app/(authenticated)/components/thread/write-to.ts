import { type Way, writeDraft } from './drafts';

/**
 * "Reply" means the cursor in the box. On a computer the box is often on the
 * page already, beside the button; everywhere else it is on the page the
 * button opens, and that box takes the cursor when it arrives.
 */

let asked: string | null = null;

/** Their box, where it is on this page and can be seen. */
function boxHere(path: string): HTMLTextAreaElement | null {
  const threads = document.querySelectorAll<HTMLElement>('[data-thread]');
  for (const thread of threads) {
    const box = thread.querySelector('textarea');
    if (thread.dataset.thread === path && box?.offsetParent) {
      return box;
    }
  }
  return null;
}

/**
 * Puts the cursor in their box. False when it is not on this page: then let
 * the link open the page that has it.
 */
export function writeTo(path: string, way?: Way): boolean {
  if (way) {
    writeDraft(path, { way });
  }
  const box = boxHere(path);
  box?.focus({ preventScroll: true });
  asked = box ? null : path;
  return box !== null;
}

/** For a box that has just arrived: whether somebody asked to write in it. */
export function askedToWrite(path: string): boolean {
  const yes = asked === path;
  asked = null;
  return yes;
}
