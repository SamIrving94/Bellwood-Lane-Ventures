import 'server-only';

import { database } from '@repo/database';
import webpush from 'web-push';
import {
  type AlertKind,
  type PushAlert,
  alertFor,
  alertPrefsKey,
  deviceLabel,
  readOffKinds,
} from './message';

/**
 * PUSH ALERTS TO THE FOUNDERS' PHONES
 * -----------------------------------
 * Standard Web Push (founders, 20 Dec 2026): the dashboard installs as a
 * home-screen app and the browser's own push service delivers the alert.
 * No app store, no third-party service, no monthly cost.
 *
 * Needs three env vars on BOTH Vercel projects (bellwood-app shows the
 * "turn on" button and sends the test; bellwood-api sends from crons and
 * webhooks): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT. Make the
 * pair once with `pnpm dlx web-push generate-vapid-keys`. When they are
 * missing every call here returns `{ skipped: true }`.
 *
 * Every alert goes to every saved device: there are two founders and both
 * want everything. Sending is never fatal to the caller: a lead is saved
 * whether or not a phone buzzes. See docs/PHONE-APP.md.
 */

export type { AlertDeal, AlertKind, PushAlert } from './message';
export {
  ALERT_CHOICES,
  alertFor,
  alertPrefsKey,
  deviceLabel,
  dueAlert,
  outwardCode,
  readOffKinds,
  TEST_ALERT,
  unknownTextAlert,
} from './message';

type Keys = { publicKey: string; privateKey: string; subject: string };

function readKeys(): Keys | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) {
    return null;
  }
  const subject =
    process.env.VAPID_SUBJECT?.trim() || 'https://bellwood-app.vercel.app';
  return { publicKey, privateKey, subject };
}

/** The key the browser needs to subscribe, or null when push is not set up. */
export function publicVapidKey(): string | null {
  return readKeys()?.publicKey ?? null;
}

export function pushConfigured(): boolean {
  return readKeys() !== null;
}

export type SendResult =
  | { skipped: true; reason: string }
  | { skipped: false; sent: number; failed: number; removed: number };

/** The push service's host, for logs: never the whole device address. */
function safeHost(endpoint: string): string {
  try {
    return new URL(endpoint).host;
  } catch {
    return 'unknown';
  }
}

type Target = { id: string; endpoint: string; p256dh: string; auth: string };

async function sendTo(
  targets: Target[],
  alert: PushAlert
): Promise<SendResult> {
  const keys = readKeys();
  if (!keys) {
    return { skipped: true, reason: 'VAPID keys not set' };
  }
  if (targets.length === 0) {
    return { skipped: true, reason: 'no devices' };
  }
  webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
  const payload = JSON.stringify(alert);

  let sent = 0;
  let failed = 0;
  const gone: string[] = [];
  const ok: string[] = [];
  await Promise.all(
    targets.map(async (t) => {
      try {
        await webpush.sendNotification(
          { endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } },
          payload,
          { TTL: 60 * 60 * 12, urgency: 'high', topic: alert.tag.slice(0, 32) }
        );
        sent += 1;
        ok.push(t.id);
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        const body = (error as { body?: string }).body;
        // 404/410: the person turned alerts off or removed the app. 403: the
        // address was made with another key pair (keys changed or were
        // pasted wrong). None of these will ever work again, so the address
        // is forgotten and the phone makes a fresh one (phone-setup.tsx).
        if (status === 404 || status === 410 || status === 403) {
          gone.push(t.id);
          console.error('[push] device address no longer works', {
            status,
            body: body?.slice(0, 300),
            host: safeHost(t.endpoint),
          });
        } else {
          failed += 1;
          console.error('[push] send failed', {
            status,
            body: body?.slice(0, 300),
            host: safeHost(t.endpoint),
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    })
  );

  if (gone.length > 0) {
    await database.pushSubscription
      .deleteMany({ where: { id: { in: gone } } })
      .catch(() => undefined);
  }
  if (ok.length > 0) {
    await database.pushSubscription
      .updateMany({ where: { id: { in: ok } }, data: { lastOkAt: new Date() } })
      .catch(() => undefined);
  }
  return { skipped: false, sent, failed, removed: gone.length };
}

/** Send one alert to every saved device. Never throws. */
export async function pushToFounders(alert: PushAlert): Promise<SendResult> {
  try {
    if (!pushConfigured()) {
      return { skipped: true, reason: 'VAPID keys not set' };
    }
    const [all, prefs] = await Promise.all([
      database.pushSubscription.findMany({
        select: {
          id: true,
          endpoint: true,
          p256dh: true,
          auth: true,
          userId: true,
        },
      }),
      database.setting
        .findMany({
          where: { key: { startsWith: 'push.alerts.' } },
          select: { key: true, value: true },
        })
        .catch(() => []),
    ]);
    // Each founder chooses what buzzes their phone (Settings → Phone app).
    const offFor = new Map(prefs.map((p) => [p.key, readOffKinds(p.value)]));
    const targets = all.filter(
      (t) => !offFor.get(alertPrefsKey(t.userId))?.includes(alert.kind)
    );
    return await sendTo(targets, alert);
  } catch (error) {
    // Most likely the table is not there yet (deploy before migrate).
    console.warn('[push] could not send', {
      error: error instanceof Error ? error.message : String(error),
    });
    return { skipped: true, reason: 'error' };
  }
}

/** Send one alert to one person's devices only (the test button). */
export async function pushToUser(
  userId: string,
  alert: PushAlert
): Promise<SendResult> {
  try {
    const targets = await database.pushSubscription.findMany({
      where: { userId },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });
    return await sendTo(targets, alert);
  } catch (error) {
    console.warn('[push] could not send', {
      error: error instanceof Error ? error.message : String(error),
    });
    return { skipped: true, reason: 'error' };
  }
}

/**
 * The alert for something that happened on a card: loads the card's first
 * name and postcode and sends. Never throws, so a call site can simply
 * `await notifyDeal(...)` without its own try.
 */
export async function notifyDeal(
  kind: Exclude<AlertKind, 'test' | 'call_due' | 'service'>,
  dealId: string,
  opts: { via?: string } = {}
): Promise<SendResult> {
  try {
    if (!pushConfigured()) {
      return { skipped: true, reason: 'VAPID keys not set' };
    }
    const deal = await database.deal.findUnique({
      where: { id: dealId },
      select: { id: true, sellerName: true, postcode: true },
    });
    if (!deal) {
      return { skipped: true, reason: 'card not found' };
    }
    return await pushToFounders(alertFor(kind, deal, opts));
  } catch (error) {
    console.warn('[push] notifyDeal failed', {
      kind,
      dealId,
      error: error instanceof Error ? error.message : String(error),
    });
    return { skipped: true, reason: 'error' };
  }
}

/** Save (or refresh) a browser's push address for this user. */
export async function saveSubscription(input: {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string | null;
}): Promise<void> {
  const device = deviceLabel(input.userAgent);
  await database.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: {
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      userId: input.userId,
      device,
    },
    update: {
      p256dh: input.p256dh,
      auth: input.auth,
      userId: input.userId,
      device,
    },
  });
}

export async function removeSubscription(where: {
  userId: string;
  endpoint?: string;
  id?: string;
}): Promise<void> {
  await database.pushSubscription.deleteMany({
    where: {
      userId: where.userId,
      ...(where.endpoint ? { endpoint: where.endpoint } : {}),
      ...(where.id ? { id: where.id } : {}),
    },
  });
}

export async function listDevices(userId: string) {
  return database.pushSubscription
    .findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, device: true, createdAt: true, lastOkAt: true },
    })
    .catch(() => null);
}

/** The kinds this founder has switched off. */
export async function getOffKinds(userId: string): Promise<AlertKind[]> {
  const row = await database.setting
    .findUnique({ where: { key: alertPrefsKey(userId) } })
    .catch(() => null);
  return readOffKinds(row?.value ?? null);
}

export async function setOffKinds(
  userId: string,
  off: AlertKind[]
): Promise<void> {
  const clean = readOffKinds({ off });
  await database.setting.upsert({
    where: { key: alertPrefsKey(userId) },
    create: {
      key: alertPrefsKey(userId),
      value: { off: clean },
      updatedBy: userId,
    },
    update: { value: { off: clean }, updatedBy: userId },
  });
}

/** How many devices get alerts, for the status line. */
export async function deviceCount(): Promise<number | null> {
  return database.pushSubscription.count().catch(() => null);
}
