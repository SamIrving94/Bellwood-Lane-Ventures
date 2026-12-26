import { getCronSecret } from '@/lib/cron-secret';
import { SCOUT_STARTED_KEY, stillLooking } from '@/lib/scout-runs';
import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * Sends the scout out to look for homes, and waits for what it found. A run
 * can take five minutes, and server actions go one at a time: as an action it
 * would have held up every other tap in the app until it was back.
 */

export const maxDuration = 300;

const SCOUT = 'https://bellwood-api.vercel.app/cron/scouting';

const Found = z.object({
  persisted: z.number().catch(0),
  sourceErrors: z.record(z.unknown()).catch({}),
});

const say = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

const stamp = (value: string, userId: string) =>
  database.setting.upsert({
    where: { key: SCOUT_STARTED_KEY },
    create: { key: SCOUT_STARTED_KEY, value, updatedBy: userId },
    update: { value, updatedBy: userId },
  });

export async function POST() {
  const userId = (await getFounderSession())?.userId;
  if (!userId) {
    return say('Only a founder can send the scout out.', 401);
  }
  const secret = getCronSecret();
  if (!secret) {
    return say(
      'The scout is not set up: CRON_SECRET is missing in Vercel.',
      503
    );
  }

  // Each run costs money. A second tap, or the other founder's, must not
  // send out a second one while the first is still looking.
  const last = await database.setting.findUnique({
    where: { key: SCOUT_STARTED_KEY },
  });
  if (stillLooking(last?.value)) {
    return say('The scout is already out looking. Give it five minutes.', 409);
  }
  await stamp(new Date().toISOString(), userId);

  try {
    const res = await fetch(SCOUT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}` },
    });
    if (!res.ok) {
      console.error(`[scout-run] the scout answered ${res.status}`);
      return say(
        'The scout could not finish. Try again in a few minutes.',
        502
      );
    }
    const found = Found.parse(await res.json());
    return NextResponse.json({
      found: found.persisted,
      missed: Object.values(found.sourceErrors).some(Boolean),
    });
  } catch (err) {
    console.error('[scout-run] no answer from the scout', err);
    return say('The scout did not answer. Try again in a few minutes.', 502);
  } finally {
    await stamp('', userId).catch(() => undefined);
  }
}
