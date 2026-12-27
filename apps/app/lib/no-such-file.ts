/**
 * AN ADDRESS THAT LOOKS LIKE A FILE, AND IS NOT THERE
 * ---------------------------------------------------
 * The sign-in check does not run on files (middleware.ts). So a file that is
 * not there must not fall to a signed-in page, not even to our own "not found"
 * (`(authenticated)/[...missing]`): that page asks who you are, and with no
 * sign-in check before it the question itself fails. 27 Dec 2026: every page
 * load on the trial copy asked for a script that was not there, and wrote an
 * error in our logs.
 *
 * Real files, and pages with a fixed address, are looked for first, so this
 * only answers for what is missing.
 */
const FILE_ENDINGS =
  'html?|css|js|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest';

/**
 * For `rewrites` in next.config.ts: exactly what middleware.ts lets past. The
 * endings are the same, and `/api` and `/trpc` are always checked there.
 */
export const NO_SUCH_FILE = {
  source: `/((?!_next/|api/|trpc/).*\\.(?:${FILE_ENDINGS}))`,
  destination: '/api/no-such-file',
};
