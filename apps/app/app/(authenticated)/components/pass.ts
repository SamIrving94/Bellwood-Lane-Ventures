/**
 * Being signed in is a pass that lasts one minute, renewed by a timer. A phone
 * stops timers while you are in another app, so after a phone call the first
 * tap could go out with an old pass and be turned away: "That did not save."
 * This waits for a new one first. With a good pass in hand it takes no time.
 */

/** Clerk leaves itself on the window once it has loaded. */
type SignIn = { session?: { getToken: () => Promise<unknown> } | null };

/** Clerk not answering must not hold a save up for ever. */
const LONGEST_MS = 4000;

export async function freshPass(): Promise<void> {
  const session = (window as Window & { Clerk?: SignIn }).Clerk?.session;
  if (!session || !navigator.onLine) {
    return;
  }
  await Promise.race([
    session.getToken().catch(() => null),
    new Promise((done) => setTimeout(done, LONGEST_MS)),
  ]);
}
