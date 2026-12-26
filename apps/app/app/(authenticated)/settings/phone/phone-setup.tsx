'use client';

import { cn } from '@repo/design-system/lib/utils';
import {
  BellRingIcon,
  CheckIcon,
  Loader2Icon,
  type LucideIcon,
  ShareIcon,
  SmartphoneIcon,
  SquarePlusIcon,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Panel } from '../../components/page-frame';
import { buttonStyle } from '../../components/seller/button-style';
import { type Phone, useAlerts } from './use-alerts';

/** Chrome and Edge offer this when an app can be put on the home screen. */
type InstallOffer = Event & { prompt: () => Promise<void> };

function useInstallOffer() {
  const [offer, setOffer] = useState<InstallOffer | null>(null);
  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault();
      setOffer(e as InstallOffer);
    };
    window.addEventListener('beforeinstallprompt', keep);
    return () => window.removeEventListener('beforeinstallprompt', keep);
  }, []);
  return offer
    ? async () => {
        await offer.prompt();
        setOffer(null);
      }
    : null;
}

function Step({
  n,
  title,
  done,
  children,
}: { n: number; title: string; done: boolean; children: ReactNode }) {
  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-full font-semibold tabular-nums',
            done
              ? 'bg-primary text-primary-foreground'
              : 'bg-foreground text-background'
          )}
        >
          {done ? <CheckIcon aria-label="Done" className="size-5" /> : n}
        </span>
        <h2 className="font-semibold text-lg">{title}</h2>
      </div>
      {/* As tall as one button from the start, so nothing jumps. */}
      <div className="flex min-h-12 flex-col justify-center gap-3 text-base">
        {children}
      </div>
    </Panel>
  );
}

const TAPS: { icon: LucideIcon; words: ReactNode }[] = [
  {
    icon: ShareIcon,
    words: (
      <>
        In Safari, tap <b>Share</b>. It is the square with an arrow.
      </>
    ),
  },
  {
    icon: SquarePlusIcon,
    words: (
      <>
        Tap <b>Add to Home Screen</b>, then <b>Add</b>.
      </>
    ),
  },
  {
    icon: SmartphoneIcon,
    words: (
      <>
        Open <b>Kept</b> from your home screen, and come back to this page.
      </>
    ),
  },
];

function Install({ phone }: { phone: Phone }) {
  const install = useInstallOffer();
  if (phone.installed) {
    return <p>Done. You are using the app now.</p>;
  }
  if (phone.kind === 'iphone') {
    return (
      <ol className="flex flex-col gap-3">
        {TAPS.map(({ icon: Icon, words }, i) => (
          <li key={i} className="flex gap-3">
            <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-link" />
            <span>{words}</span>
          </li>
        ))}
      </ol>
    );
  }
  if (install) {
    return (
      <div className="flex">
        <button
          type="button"
          onClick={install}
          className={cn(buttonStyle(true), 'px-5')}
        >
          Install Kept
        </button>
      </div>
    );
  }
  return phone.kind === 'android' ? (
    <p>
      In Chrome, tap the three dots at the top right. Then tap{' '}
      <b>Install app</b> or <b>Add to Home screen</b>.
    </p>
  ) : (
    <p>You do not need this on a computer. Open this page on your phone.</p>
  );
}

export function PhoneSetup({
  vapidKey,
  ready,
}: {
  vapidKey: string | null;
  /** The place we keep each phone's address can be reached. */
  ready: boolean;
}) {
  const { phone, on, busy, said, turnOn, turnOff, test } = useAlerts(vapidKey);
  const Icon = busy ? Loader2Icon : BellRingIcon;

  const alerts = (now: Phone) => {
    if (now.kind === 'iphone' && !now.installed) {
      return <p>On an iPhone, do step 1 first. Then open Kept from there.</p>;
    }
    if (!now.canAlert) {
      return <p>This browser cannot get alerts. Try Chrome, Edge or Safari.</p>;
    }
    if (!ready) {
      return <p>We could not check your phone just now. Try again soon.</p>;
    }
    return (
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={on ? test : turnOn}
          className={cn(buttonStyle(!on), 'px-4')}
        >
          <Icon
            aria-hidden
            className={cn('size-5 shrink-0', busy && 'animate-spin')}
          />
          {on
            ? 'Send me a test'
            : `Turn on alerts on this ${now.kind === 'computer' ? 'computer' : 'phone'}`}
        </button>
        {on && (
          <button
            type="button"
            disabled={busy}
            onClick={turnOff}
            className={cn(buttonStyle(false), 'px-4')}
          >
            Turn off here
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <Step
        n={1}
        title="Put Kept on your home screen"
        done={phone?.installed ?? false}
      >
        {phone && <Install phone={phone} />}
      </Step>
      <Step n={2} title="Turn on alerts" done={on}>
        {phone && alerts(phone)}
        {said && (
          <p role="status" className="animate-appear font-medium">
            {said}
          </p>
        )}
      </Step>
    </div>
  );
}
