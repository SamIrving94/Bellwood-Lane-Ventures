import { clerkClient } from '@repo/auth/server';

/**
 * Who on our side did something, by first name. Texts, emails and calls keep
 * the sign-in id of the person who made them; this turns it into "Ant".
 */

/** Names hardly change, so one look-up lasts as long as the server does. */
const known = new Map<string, string>();

/** A failed look-up leaves the name out, and the screen says "Kept". */
export async function loadStaffNames(
  ids: (string | null)[]
): Promise<Map<string, string>> {
  const missing = [...new Set(ids)].filter(
    (id): id is string => id !== null && !known.has(id)
  );
  if (missing.length > 0) {
    try {
      const client = await clerkClient();
      const { data } = await client.users.getUserList({
        userId: missing,
        limit: 50,
      });
      for (const user of data) {
        if (user.firstName) {
          known.set(user.id, user.firstName);
        }
      }
    } catch (err) {
      console.warn('[staff-names] could not read names', err);
    }
  }
  return known;
}
