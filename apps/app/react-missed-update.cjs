/**
 * React's own fix for a tap that saves, or opens a page, while the screen
 * stays as it was until something else on it changes. The React inside Next
 * 15.5 still has the fault (facebook/react#35821). It was fixed in #36134 and
 * is in Next from 16.3. This puts the same line in when the app is built.
 *
 * 24 Dec 2026, on a finished build: 13 of 16 taps sat for five seconds or more
 * (opening a seller from the Inbox, sending them an email). With the line, none
 * did. `pnpm dev` never shows it, so test taps on `next build`.
 *
 * On Next 16.3 or later, delete this file, its test and its lines in
 * next.config.ts.
 */
'use strict';

// A wake-up that arrives while React is drawing was dropped. Now it is noted,
// so React draws again.
const DROPPED =
  /\? 0 === \(executionContext & 2\) && prepareFreshStack\(root, 0\)(\s*: \(workInProgressRootPingedLanes \|= pingedLanes\))/;
const NOTED =
  '? 0 === (executionContext & 2) ? prepareFreshStack(root, 0) : (workInProgressRootPingedLanes |= pingedLanes)$1';

/** A webpack loader: React's code in, the same code with the fix out. */
module.exports = (source) => {
  if (!DROPPED.test(source)) {
    // Loud on purpose: losing this quietly would bring the dead taps back.
    throw new Error(
      'React has changed, so apps/app/react-missed-update.cjs no longer fits. If this Next has facebook/react#36134 (16.3 or later), delete that file, its test and its lines in next.config.ts.'
    );
  }
  return source.replace(DROPPED, NOTED);
};
