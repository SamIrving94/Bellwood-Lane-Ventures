'use client';

import {
  BellRingIcon,
  CheckCircle2Icon,
  Loader2Icon,
  ShareIcon,
  SmartphoneIcon,
  SquarePlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { forgetPushDevice, savePushDevice, sendTestAlert } from './actions';

type Device = {
  id: string;
  device: string;
  added: string;
  lastOk: string | null;
};

type InstallPrompt = Event & { prompt: () => Promise<void> };

type Platform = 'ios' | 'android' | 'desktop';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

export function PhoneSetup({
  vapidKey,
  tableReady,
  devices,
}: {
  vapidKey: string | null;
  tableReady: boolean;
  devices: Device[];
}) {
  const [platform, setPlatform] = useState<Platform>('desktop');
  const [installed, setInstalled] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(
    null
  );
  const [supported, setSupported] = useState(true);
  const [permission, setPermission] = useState<
    NotificationPermission | 'unknown'
  >('unknown');
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent;
    const ios =
      /iPhone|iPad|iPod/.test(ua) ||
      (ua.includes('Mac') && navigator.maxTouchPoints > 1);
    setPlatform(ios ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop');
    setInstalled(
      window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true
    );
    const ok =
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    setSupported(ok);
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
    if (ok) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.pushManager.getSubscription())
        .then((sub) => setSubscribed(Boolean(sub)))
        .catch(() => undefined);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const turnOn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (!vapidKey) {
        setMessage(
          'Alerts are not set up on the server yet. See docs/PHONE-APP.md.'
        );
        return;
      }
      const reg = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });
      await navigator.serviceWorker.ready;
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') {
        setMessage(
          result === 'denied'
            ? 'Alerts are blocked for Kept. Allow them in your phone’s settings, then try again.'
            : 'No problem. Tap the button again when you are ready.'
        );
        return;
      }
      const saved = await subscribeAndSave(reg, false);
      if (!saved.ok) {
        setMessage(saved.error);
        return;
      }
      setSubscribed(true);
      setMessage('Alerts are on. Sending a test now…');
      await testWithRepair(reg);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? `That did not work: ${error.message}`
          : 'That did not work.'
      );
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await forgetPushDevice({ endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMessage('Alerts are off on this device.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * This phone's push address, saved on the server. `fresh` throws the old
   * one away first. An address made with an older key (or one the push
   * service has dropped) is also replaced: reusing it is why a test can
   * fail with the device still listed.
   */
  const subscribeAndSave = async (
    reg: ServiceWorkerRegistration,
    fresh: boolean
  ) => {
    let sub = await reg.pushManager.getSubscription();
    const wanted = urlBase64ToUint8Array(vapidKey ?? '');
    const made = sub?.options.applicationServerKey
      ? new Uint8Array(sub.options.applicationServerKey)
      : null;
    const sameKey =
      made !== null &&
      made.length === wanted.length &&
      made.every((b, i) => b === wanted[i]);
    if (sub && (fresh || !sameKey)) {
      await forgetPushDevice({ endpoint: sub.endpoint }).catch(() => null);
      await sub.unsubscribe().catch(() => false);
      sub = null;
    }
    sub ??= await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: wanted,
    });
    return savePushDevice(sub.toJSON());
  };

  /** Send a test; if no device got it, make a fresh address and try once more. */
  const testWithRepair = async (reg?: ServiceWorkerRegistration | null) => {
    const first = await sendTestAlert();
    if (!first.repair || !reg || Notification.permission !== 'granted') {
      setMessage(first.text);
      return;
    }
    setMessage('Fixing this phone’s alert link…');
    const saved = await subscribeAndSave(reg, true);
    if (!saved.ok) {
      setMessage(saved.error);
      return;
    }
    setSubscribed(true);
    const second = await sendTestAlert();
    setMessage(
      second.repair
        ? 'Still could not reach this phone. Tap Turn off here, then turn alerts on again.'
        : second.text
    );
  };

  const test = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      await testWithRepair(reg);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? `That did not work: ${error.message}`
          : 'That did not work.'
      );
    } finally {
      setBusy(false);
    }
  };

  const iosNeedsInstall = platform === 'ios' && !installed;

  return (
    <div className="flex flex-col gap-4">
      {/* Step 1 */}
      <Step n={1} done={installed} title="Put Kept on your home screen">
        {installed ? (
          <p>Done. You are using the app.</p>
        ) : platform === 'ios' ? (
          <ol className="flex flex-col gap-2">
            <li className="flex items-center gap-2">
              <ShareIcon className="h-4 w-4 shrink-0" /> In Safari, tap{' '}
              <b>Share</b> (the square with an arrow).
            </li>
            <li className="flex items-center gap-2">
              <SquarePlusIcon className="h-4 w-4 shrink-0" /> Tap{' '}
              <b>Add to Home Screen</b>, then <b>Add</b>.
            </li>
            <li className="flex items-center gap-2">
              <SmartphoneIcon className="h-4 w-4 shrink-0" /> Open <b>Kept</b>{' '}
              from your home screen and come back here.
            </li>
          </ol>
        ) : installPrompt ? (
          <button
            type="button"
            onClick={async () => {
              await installPrompt.prompt();
              setInstallPrompt(null);
            }}
            className="rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground"
          >
            Install Kept
          </button>
        ) : platform === 'android' ? (
          <p>
            In Chrome, tap <b>⋮</b> (top right), then <b>Install app</b> or{' '}
            <b>Add to Home screen</b>.
          </p>
        ) : (
          <p>
            On a computer this is optional. Open this page on your phone to put
            Kept on its home screen.
          </p>
        )}
      </Step>

      {/* Step 2 */}
      <Step
        n={2}
        done={subscribed && permission === 'granted'}
        title="Turn on alerts"
      >
        {supported ? (
          tableReady ? (
            subscribed && permission === 'granted' ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={test}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2Icon className="h-4 w-4 animate-spin" />
                  ) : (
                    <BellRingIcon className="h-4 w-4" />
                  )}
                  Send me a test
                </button>
                <button
                  type="button"
                  onClick={turnOff}
                  disabled={busy}
                  className="rounded-full border px-5 py-2.5 font-medium"
                >
                  Turn off here
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={turnOn}
                disabled={busy || iosNeedsInstall}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground disabled:opacity-50"
              >
                {busy ? (
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                ) : (
                  <BellRingIcon className="h-4 w-4" />
                )}
                Turn on alerts on this{' '}
                {platform === 'desktop' ? 'computer' : 'phone'}
              </button>
            )
          ) : (
            <p>The database needs one update first (pnpm migrate:add-only).</p>
          )
        ) : (
          <p>
            {iosNeedsInstall
              ? 'On iPhone, alerts work once Kept is on your home screen. Do step 1, then open Kept from the home screen.'
              : 'This browser cannot get alerts. Try Chrome, Edge, Firefox or Safari.'}
          </p>
        )}
        {iosNeedsInstall && supported && (
          <p className="mt-2 text-xs">On iPhone, do step 1 first.</p>
        )}
        {message && (
          <p className="mt-3 rounded-lg bg-soft p-3 text-forest">{message}</p>
        )}
      </Step>

      {/* Devices */}
      {devices.length > 0 && (
        <div className="rounded-xl border p-4">
          <p className="font-medium">Your devices with alerts</p>
          <ul className="mt-2 divide-y">
            {devices.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between py-2 text-sm"
              >
                <span>
                  <span className="font-medium">{d.device}</span>
                  <span className="block text-muted-foreground text-xs">
                    Added {d.added}
                    {d.lastOk ? ` · last alert ${d.lastOk}` : ''}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${d.device}`}
                  onClick={() => forgetPushDevice({ id: d.id })}
                  className="rounded-full p-2 text-muted-foreground hover:bg-accent"
                >
                  <Trash2Icon className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Step({
  n,
  done,
  title,
  children,
}: {
  n: number;
  done: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex items-center gap-3">
        {done ? (
          <CheckCircle2Icon className="h-7 w-7 text-leaf" />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground font-semibold text-background text-sm">
            {n}
          </span>
        )}
        <h2 className="font-semibold">{title}</h2>
      </div>
      <div className="text-muted-foreground text-sm">{children}</div>
    </section>
  );
}
