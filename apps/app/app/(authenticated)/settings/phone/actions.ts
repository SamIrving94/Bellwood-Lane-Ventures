'use server';

import { requireFounder } from '@repo/auth/server';
import {
  TEST_ALERT,
  listDevices,
  pushToUser,
  removeSubscription,
  saveSubscription,
  setOffKinds,
} from '@repo/push';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

/** Settings → Phone app. Each action checks the founder itself. */

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({
    p256dh: z.string().min(10).max(200),
    auth: z.string().min(8).max(100),
  }),
});

export async function savePushDevice(
  input: unknown
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId } = await requireFounder();
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'This browser sent an address we cannot use.' };
  }
  // Only the browsers' own push services: an address anywhere else would
  // make our server call a stranger's URL.
  const host = new URL(parsed.data.endpoint).hostname;
  if (
    !/(^|\.)(push\.apple\.com|fcm\.googleapis\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(
      host
    )
  ) {
    return {
      ok: false,
      error: 'This browser’s push service is not one we know.',
    };
  }
  try {
    await saveSubscription({
      userId,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent: (await headers()).get('user-agent'),
    });
  } catch {
    return {
      ok: false,
      error: 'Could not save. The database may need `pnpm migrate:add-only`.',
    };
  }
  revalidatePath('/settings/phone');
  return { ok: true };
}

export async function forgetPushDevice(input: {
  id?: string;
  endpoint?: string;
}): Promise<void> {
  const { userId } = await requireFounder();
  await removeSubscription({ userId, ...input }).catch(() => undefined);
  revalidatePath('/settings/phone');
}

/**
 * `repair` is true when no device got it and the push service said the
 * address is dead or failed: the phone then throws its address away, makes
 * a fresh one with today's key and tries once more (phone-setup.tsx).
 */
export async function sendTestAlert(): Promise<{
  text: string;
  repair: boolean;
}> {
  const { userId } = await requireFounder();
  const result = await pushToUser(userId, TEST_ALERT);
  if (result.skipped) {
    return {
      repair: result.reason === 'no devices',
      text:
        result.reason === 'VAPID keys not set'
          ? 'Alerts are not set up on the server yet (VAPID keys).'
          : result.reason === 'no devices'
            ? 'Turn alerts on first.'
            : 'Could not send. Try again.',
    };
  }
  if (result.sent > 0) {
    return {
      repair: false,
      text: `Sent to ${result.sent} device${result.sent === 1 ? '' : 's'}. It should buzz in a few seconds.`,
    };
  }
  return {
    repair: true,
    text: 'Could not reach your devices. Turn alerts off and on again.',
  };
}

export async function myDevices() {
  const { userId } = await requireFounder();
  return listDevices(userId);
}

/** Which alerts buzz this founder's devices (all on unless switched off). */
export async function saveAlertChoices(
  off: string[]
): Promise<{ ok: boolean; error?: string }> {
  const { userId } = await requireFounder();
  try {
    await setOffKinds(userId, off as Parameters<typeof setOffKinds>[1]);
  } catch {
    return { ok: false, error: 'Could not save. Try again.' };
  }
  revalidatePath('/settings/phone');
  return { ok: true };
}
