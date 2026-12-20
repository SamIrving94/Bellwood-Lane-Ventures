import {
  ALERT_CHOICES,
  deviceCount,
  getOffKinds,
  listDevices,
  publicVapidKey,
} from '@repo/push';
import { requireFounder } from '@repo/auth/server';
import type { Metadata } from 'next';
import { Header } from '../../components/header';
import { AlertChoices } from './alert-choices';
import { PhoneSetup } from './phone-setup';

export const metadata: Metadata = {
  title: 'Phone app — Kept',
  description: 'Put Kept on your home screen and get alerts',
};

export const dynamic = 'force-dynamic';

const PhoneSettingsPage = async () => {
  const { userId } = await requireFounder();
  const [devices, off, total] = await Promise.all([
    listDevices(userId),
    getOffKinds(userId),
    deviceCount(),
  ]);
  const key = publicVapidKey();

  return (
    <>
      <Header
        pages={[{ title: 'Settings', url: '/settings' }]}
        page="Phone app"
      />
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 md:p-6">
        <div>
          <h1 className="font-semibold text-xl">Kept on your phone</h1>
          <p className="text-muted-foreground text-sm">
            Two steps. No app store. Your phone buzzes when a new lead lands, a
            seller emails or texts, or a call is booked.
          </p>
        </div>
        <PhoneSetup
          vapidKey={key}
          tableReady={devices !== null}
          devices={(devices ?? []).map((d) => ({
            id: d.id,
            device: d.device ?? 'Device',
            added: d.createdAt.toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              timeZone: 'Europe/London',
            }),
            lastOk: d.lastOkAt
              ? d.lastOkAt.toLocaleString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'Europe/London',
                })
              : null,
          }))}
        />
        <AlertChoices
          choices={ALERT_CHOICES.map((c) => ({ kind: c.kind, label: c.label }))}
          off={off}
        />
        <div className="rounded-xl border p-4 text-sm">
          <p className="font-medium">Status</p>
          <ul className="mt-2 flex flex-col gap-1 text-muted-foreground">
            <li>
              {key
                ? '✅ Alerts are set up on the server'
                : '⚠️ Server keys missing (VAPID). Alerts are off for everyone.'}
            </li>
            <li>
              {total === null
                ? '⚠️ The database needs its phone table (pnpm migrate:add-only)'
                : `📱 ${total} device${total === 1 ? '' : 's'} get alerts (yours and Ant’s)`}
            </li>
          </ul>
        </div>
        <div className="rounded-xl border p-4 text-muted-foreground text-sm">
          <p className="font-medium text-foreground">What an alert shows</p>
          <p className="mt-1">
            What happened, the seller’s first name and the start of the
            postcode, e.g. “New lead · Margaret, SE9”. Never a phone number,
            email, address or price, because a locked phone can be read by
            anyone nearby. Tap it to open the card.
          </p>
        </div>
      </div>
    </>
  );
};

export default PhoneSettingsPage;
