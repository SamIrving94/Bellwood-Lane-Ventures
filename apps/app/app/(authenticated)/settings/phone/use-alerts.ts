'use client';

import { useCallback, useEffect, useState } from 'react';
import { thisDevice } from '../../components/this-device';
import { forgetPushDevice, savePushDevice, sendTestAlert } from './actions';

/**
 * Whether this phone can get alerts, whether it does, and turning them on and
 * off. The browser holds an address for this phone, and we keep a copy.
 */

export type Kind = 'iphone' | 'android' | 'computer';

export type Phone = {
  kind: Kind;
  /** Opened from the home screen, not in a browser. */
  installed: boolean;
  canAlert: boolean;
  /** Said no to alerts, so the browser will not ask again. */
  blocked: boolean;
};

const NOT_WORKED =
  'That did not work. Close Kept, open it again, and try once more.';

function lookAtPhone(): Phone {
  const ua = navigator.userAgent;
  const iphone =
    /iPhone|iPad|iPod/.test(ua) ||
    (ua.includes('Mac') && navigator.maxTouchPoints > 1);
  const other = /Android/.test(ua) ? 'android' : 'computer';
  return {
    kind: iphone ? 'iphone' : other,
    installed:
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true,
    canAlert:
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window,
    blocked: 'Notification' in window && Notification.permission === 'denied',
  };
}

function bytesOf(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const addressNow = async () =>
  (await navigator.serviceWorker.getRegistration())?.pushManager
    .getSubscription()
    .then((sub) => sub ?? null) ?? null;

const same = (a: ArrayBuffer | null, b: Uint8Array) => {
  const bytes = a && new Uint8Array(a);
  return (
    bytes !== null &&
    bytes.length === b.length &&
    bytes.every((byte, i) => byte === b[i])
  );
};

/**
 * This phone's address, saved with us. An address made with an older key, or
 * one the phone company has dropped, is thrown away first: keeping it is why
 * a test can fail with the phone still on the list.
 */
async function saveAddress(key: string, fresh: boolean) {
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const wanted = bytesOf(key);
  let sub = await reg.pushManager.getSubscription();
  if (sub && (fresh || !same(sub.options.applicationServerKey, wanted))) {
    await forgetPushDevice({ endpoint: sub.endpoint }).catch(() => undefined);
    await sub.unsubscribe().catch(() => false);
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: wanted,
  });
  return savePushDevice(sub.toJSON());
}

/** Sends a test. If it reaches nobody, makes a new address and tries again. */
async function sendTest(key: string): Promise<string> {
  const first = await sendTestAlert();
  if (!first.repair || Notification.permission !== 'granted') {
    return first.text;
  }
  const saved = await saveAddress(key, true);
  if (!saved.ok) {
    return saved.error;
  }
  const second = await sendTestAlert();
  return second.repair
    ? `We still could not reach this ${thisDevice()}. Turn alerts off here, then on again.`
    : second.text;
}

export function useAlerts(key: string | null) {
  /** Null until we have looked: only the browser knows. */
  const [phone, setPhone] = useState<Phone | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  useEffect(() => {
    const now = lookAtPhone();
    if (!now.canAlert) {
      setPhone(now);
      return;
    }
    addressNow()
      .then((sub) => setOn(Boolean(sub) && !now.blocked))
      .catch(() => undefined)
      .finally(() => setPhone(now));
  }, []);

  /** One at a time, with what came of it said under the button. */
  const run = useCallback(async (work: () => Promise<string>) => {
    setBusy(true);
    setSaid(null);
    setSaid(await work().catch(() => NOT_WORKED));
    setBusy(false);
  }, []);

  return {
    phone,
    on,
    busy,
    said,
    turnOn: () =>
      run(async () => {
        if (!key) {
          return 'Kept’s own alert keys are missing. Ask Sam to add them.';
        }
        const answer = await Notification.requestPermission();
        if (answer !== 'granted') {
          setPhone(lookAtPhone());
          return answer === 'denied'
            ? 'Alerts are blocked for Kept. Allow them in your phone’s settings, then come back.'
            : 'No problem. Tap the button again when you are ready.';
        }
        const saved = await saveAddress(key, false);
        if (!saved.ok) {
          return saved.error;
        }
        setOn(true);
        return `Alerts are on. ${await sendTest(key)}`;
      }),
    turnOff: () =>
      run(async () => {
        const sub = await addressNow();
        if (sub) {
          await forgetPushDevice({ endpoint: sub.endpoint });
          await sub.unsubscribe();
        }
        setOn(false);
        return 'Alerts are off on this device.';
      }),
    test: () => run(() => sendTest(key ?? '')),
  };
}
