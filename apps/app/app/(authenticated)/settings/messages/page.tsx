import { getWhatsappTemplate } from '@/lib/message-settings';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { getSmsSettings, loadVariantStats, smsConfigured } from '@repo/sms';
import { SMS_RULES } from '@repo/sms/rules';
import { CheckIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FoldRow } from '../../components/fold-row';
import { Page, Panel, Section } from '../../components/page-frame';
import { EDGE_BUTTON } from '../../components/seller/button-style';
import { Texts } from './texts';
import { WhatsappRow } from './whatsapp-row';

export const metadata: Metadata = {
  title: 'What we text sellers — Kept',
  description: 'What we say to sellers first',
};

export const dynamic = 'force-dynamic';

const MessagesSettingsPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [whatsapp, sms, stats] = await Promise.all([
    getWhatsappTemplate(),
    getSmsSettings(database),
    loadVariantStats(database).catch(() => null),
  ]);
  return (
    <Page
      title="Messages"
      intro="What we say to a seller first. Short, friendly, and never a price."
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      {!smsConfigured() && (
        <Panel className="flex flex-wrap items-center justify-between gap-x-4 border-warn-line bg-warn-soft py-3 text-warn-ink">
          <p className="font-medium">
            The text number is not set up, so no texts go out yet.
          </p>
          <Link href="/settings/text-number" className={EDGE_BUTTON}>
            Set it up
          </Link>
        </Panel>
      )}
      <Texts initial={sms} stats={stats} />
      <Section title="The rest">
        <Panel flush>
          <WhatsappRow initial={whatsapp} />
          <FoldRow
            title="The rules every text follows"
            status="Checked each time you save, and tested every Monday"
          >
            <ul className="flex flex-col gap-2.5">
              {SMS_RULES.map((r) => (
                <li key={r.id} className="flex gap-3">
                  <CheckIcon
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-good-ink"
                  />
                  {r.text}
                </li>
              ))}
            </ul>
          </FoldRow>
        </Panel>
      </Section>
    </Page>
  );
};

export default MessagesSettingsPage;
