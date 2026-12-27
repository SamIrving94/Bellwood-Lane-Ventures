import { shortDay, ukOn } from '@/lib/uk-time';
import { requireFounder } from '@repo/auth/server';
import {
  ALERT_CHOICES,
  getOffKinds,
  listDevices,
  publicVapidKey,
} from '@repo/push';
import type { Metadata } from 'next';
import { Page, Section } from '../../components/page-frame';
import { AlertChoices } from './alert-choices';
import { Devices } from './devices';
import { PhoneSetup } from './phone-setup';

export const metadata: Metadata = {
  title: 'Phone app — Kept',
  description: 'Put Kept on your home screen and get alerts',
};

export const dynamic = 'force-dynamic';

const PhoneSettingsPage = async () => {
  const { userId } = await requireFounder();
  const [devices, off] = await Promise.all([
    listDevices(userId),
    getOffKinds(userId),
  ]);
  return (
    <Page
      title="Kept on your phone"
      intro="Two steps, and no app store. Then your phone buzzes when a seller gets in touch."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      <PhoneSetup vapidKey={publicVapidKey()} ready={devices !== null} />
      <Section
        title="What makes it buzz"
        intro="Only for you. An alert says what happened, the seller’s first name and the start of the postcode. It never shows a number, an address or a price."
      >
        <AlertChoices
          choices={ALERT_CHOICES.map((c) => ({ kind: c.kind, label: c.label }))}
          off={off}
        />
      </Section>
      {devices && devices.length > 0 && (
        <Section title="Your devices with alerts">
          <Devices
            devices={devices.map((d) => ({
              id: d.id,
              name: d.device ?? 'A device',
              about: d.lastOkAt
                ? `Last alert ${ukOn(d.lastOkAt)}`
                : `Added on ${shortDay(d.createdAt)}. No alerts yet`,
            }))}
          />
        </Section>
      )}
    </Page>
  );
};

export default PhoneSettingsPage;
