'use server';

import {
  MARKETING_ACCESS_KEY,
  type MarketingViewer,
  addMarketingViewer,
  parseMarketingViewers,
  removeMarketingViewer,
} from '@/lib/marketing-access';
import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

export type MarketingAccessResult =
  | { ok: true; viewers: MarketingViewer[] }
  | { ok: false; error: string };

const SIGN_IN_AGAIN = 'Please sign in again.';

const readViewers = async (): Promise<MarketingViewer[]> => {
  const row = await database.setting.findUnique({
    where: { key: MARKETING_ACCESS_KEY },
    select: { value: true },
  });
  return parseMarketingViewers(row?.value);
};

const writeViewers = async (viewers: MarketingViewer[], userId: string) => {
  const value = { viewers };
  await database.setting.upsert({
    where: { key: MARKETING_ACCESS_KEY },
    create: { key: MARKETING_ACCESS_KEY, value, updatedBy: userId },
    update: { value, updatedBy: userId },
  });
  revalidatePath('/settings/marketing-access');
};

/**
 * Let one more person open the Marketing report. Founders only: a marketer
 * must never be able to add another (they do not pass `getFounderSession`).
 * It takes effect on that person's next page load; no deploy.
 */
export async function grantMarketingAccess(
  email: string
): Promise<MarketingAccessResult> {
  const session = await getFounderSession();
  if (!session) {
    return { ok: false, error: SIGN_IN_AGAIN };
  }

  const result = addMarketingViewer(await readViewers(), {
    email,
    addedBy: session.userId,
    now: new Date(),
  });
  if (!result.ok) {
    return result;
  }

  await writeViewers(result.viewers, session.userId);
  console.info(
    `[marketing-access] ${session.userId} granted access (${result.viewers.length} on the list)`
  );
  return result;
}

/** Take someone off. Their next page load is refused. */
export async function revokeMarketingAccess(
  email: string
): Promise<MarketingAccessResult> {
  const session = await getFounderSession();
  if (!session) {
    return { ok: false, error: SIGN_IN_AGAIN };
  }

  const viewers = removeMarketingViewer(await readViewers(), email);
  await writeViewers(viewers, session.userId);
  console.info(
    `[marketing-access] ${session.userId} removed access (${viewers.length} on the list)`
  );
  return { ok: true, viewers };
}
