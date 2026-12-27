import { showNews } from '@/lib/whats-new';
import { auth, isFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * Has this person seen the newest release note? Kept for each of us and not
 * for each phone, so a new phone or a second computer does not show it again.
 * A route and not a server action: it is asked as the app opens, and actions
 * run one after another, so it would hold up the first tap.
 */

const Ask = z.object({
  id: z.string().min(1).max(80),
  /** The last one this phone or computer remembers. */
  here: z.string().max(80).nullable(),
  /** They have just closed it. */
  seen: z.boolean().default(false),
});

export async function POST(request: Request) {
  if (!(await isFounder())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { userId } = await auth();
  const asked = Ask.safeParse(await request.json().catch(() => null));
  if (!(asked.success && userId)) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
  const { id, here, seen } = asked.data;
  const key = `whats-new.seen.${userId}`;
  try {
    const kept = await database.setting.findUnique({ where: { key } });
    const known = typeof kept?.value === 'string' ? kept.value : null;
    const show = !seen && showNews({ id, here, known });
    if (!show && known !== id) {
      await database.setting.upsert({
        where: { key },
        create: { key, value: id, updatedBy: userId },
        update: { value: id, updatedBy: userId },
      });
    }
    return NextResponse.json({ show });
  } catch (error) {
    console.error('[whats-new] could not look', error);
    return NextResponse.json({ error: 'Not now' }, { status: 503 });
  }
}
