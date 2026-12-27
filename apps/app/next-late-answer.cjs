/**
 * Keeps you on the page you chose. In Next 15.5, when a page's answer lands
 * after you have left it, that page comes back on screen under the new page's
 * address. It happens between pages with the same parent: tap one seller in
 * the Inbox, then another, and the first one's messages showed under the
 * second one's address. The slower the signal, the longer it can happen for.
 *
 * 26 Dec 2026, on a finished build: two sellers tapped a moment apart went
 * wrong 32 times in 40, and a fast Back from a scouted home 46 times in 56.
 * With this, none did. A late answer is still kept, so opening that page again
 * is quick. It just no longer moves you.
 *
 * Next 16 has a new router. When we move to it, check this still happens
 * (`next build`, slow signal, two fast taps) before keeping this file.
 */
'use strict';

// The last look at a late answer before Next puts it on screen.
const BEFORE =
  /(\n\s*)(if \(\(0, _isnavigatingtonewrootlayout\.isNavigatingToNewRootLayout\)\(currentTree, newTree\)\) \{)/;

// Where you are, and where you were when the page was asked for, are two trees
// of address parts. The same parts means you have not moved.
const HELPER = `
function sameplace(here, asked) {
    if (!here || !asked || String(here[0]) !== String(asked[0])) {
        return false;
    }
    const parts = new Set([...Object.keys(here[1]), ...Object.keys(asked[1])]);
    return [...parts].every((part) => sameplace(here[1][part], asked[1][part]));
}
`;

const KEPT_BUT_NOT_SHOWN = `$1if (!sameplace(state.tree, action.previousTree)) {
            const kept = (0, _approuter.createEmptyCacheNode)();
            (0, _applyflightdata.applyFlightData)(navigatedAt, currentCache, kept, normalizedFlightData);
            mutable.cache = kept;
            currentCache = kept;
            continue;
        }$1$2`;

/** A webpack loader: Next's file in, the same file with the check added. */
module.exports = (source) => {
  if (!BEFORE.test(source)) {
    // Loud on purpose: losing this quietly would show the wrong seller again.
    throw new Error(
      'Next has changed, so apps/app/next-late-answer.cjs no longer fits. Read the note at the top of that file.'
    );
  }
  return `${source.replace(BEFORE, KEPT_BUT_NOT_SHOWN)}${HELPER}`;
};
