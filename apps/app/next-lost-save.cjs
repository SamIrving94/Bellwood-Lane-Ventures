/**
 * Stops a save from being lost without a word. Next 15.5 does pages and saves
 * one at a time, in a queue. A new page jumps the queue and takes the place of
 * what was going on, but the end of the queue still pointed at the one it had
 * replaced. A save asked for just then was added behind that one, and never
 * sent: no "Saved.", no "That did not save", and the button dead from then on.
 *
 * 26 Dec 2026, on a finished build: Pass on a scouted home saves and opens the
 * next one. Pressed while the page was being read again, 4 of 4 were lost, and
 * about 1 in 20 when going through homes quickly. With this, none were.
 *
 * The second line is the same fault from the other side: a save that had been
 * replaced, and then failed, ended the turn of the page that replaced it, and
 * you were put back where you came from.
 *
 * Next has both from 16.3. When we move to it, delete this file, its test and
 * its lines in next.config.ts.
 */
'use strict';

const CHANGES = [
  [
    /(\n\s*)(newAction\.next = actionQueue\.pending\.next;)/,
    '$1$2$1if (actionQueue.last === actionQueue.pending) actionQueue.last = newAction;',
  ],
  [
    /(\(err\)\s*=>\s*\{\s*)(runRemainingActions\(actionQueue, setState\);)/,
    '$1if (!action.discarded) $2',
  ],
];

/** A webpack loader: Next's file in, the same file mended. */
module.exports = (source) => {
  let code = source;
  for (const [before, after] of CHANGES) {
    if (!before.test(code)) {
      // Loud on purpose: losing this quietly would lose saves again.
      throw new Error(
        'Next has changed, so apps/app/next-lost-save.cjs no longer fits. If this Next is 16.3 or later, delete that file, its test and its lines in next.config.ts.'
      );
    }
    code = code.replace(before, after);
  }
  return code;
};
