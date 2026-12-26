/**
 * Keeps the page you are reading when it could not be read again. In Next 15.5
 * a re-read that fails opens the whole page afresh, and with no signal that
 * means losing it: "No internet" in place of what was on screen. An open
 * conversation looks for new messages every 20 seconds, so on a finished build
 * (26 Dec 2026) it was gone within 20 seconds of losing the signal. Walking out
 * of the Wi-Fi was enough, half way through typing a reply.
 *
 * With this, a re-read that fails changes nothing and the next one tries again.
 * The same when the server answers with an error. Opening another page, being
 * signed out and a new version of the app all still work as Next has them.
 *
 * When we move to a new Next, check this still happens (`next build`, open a
 * conversation, turn the network off, wait 20 seconds) before keeping this file.
 */
'use strict';

/** The two files it takes: one learns the read was lost, the other acts on it. */
const CHANGES = {
  'fetch-server-response.js': [
    [
      /(catch \(err\) \{[\s\S]*?return \{)(\s*flightData: url\.toString\(\),)/,
      '$1 lost: true,$2',
    ],
    [
      /return doMpaNavigation\(responseUrl\.toString\(\)\);/,
      'return { ...doMpaNavigation(responseUrl.toString()), lost: res.status >= 500 };',
    ],
  ],
  'refresh-reducer.js': [
    [
      /(\n\s*)(let \{ flightData, canonicalUrl: canonicalUrlOverride \} = param;)/,
      '$1if (param.lost) return state;$1$2',
    ],
  ],
};

const mend = (source, file) => {
  let code = source;
  for (const [before, after] of CHANGES[file]) {
    if (!before.test(code)) {
      // Loud on purpose: losing this quietly would lose the page again.
      throw new Error(
        `Next has changed, so apps/app/next-lost-signal.cjs no longer fits ${file}. Read the note at the top of that file.`
      );
    }
    code = code.replace(before, after);
  }
  return code;
};

/** A webpack loader: one of Next's two files in, the same file mended. */
module.exports = function lostSignal(source) {
  return mend(source, this.resourcePath.split(/[\\/]/).pop());
};
module.exports.mend = mend;
