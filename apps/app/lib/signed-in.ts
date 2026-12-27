import { auth } from '@repo/auth/server';
import { redirect } from 'next/navigation';

/**
 * THE SECOND LOCK
 * ---------------
 * The first is the gate in middleware.ts: it turns away anybody who is not a
 * founder, on every request. This one is for the day a request gets round it.
 * On 27 Dec 2026 one could: an address with ".js" in the middle counted as a
 * file, the gate did not run, and the Inbox list went out to a visitor who had
 * not signed in.
 *
 * So every page and layout asks this before it reads anything. A layout cannot
 * ask for the pages inside it, nor a page for its layout: Next draws them at
 * the same time and sends each as it is ready.
 * `__tests__/second-lock.test.ts` fails when one does not ask first.
 */
export const signedInOnly = async (): Promise<void> => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
};
