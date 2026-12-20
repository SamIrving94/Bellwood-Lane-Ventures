import { getWhatsappTemplate } from '@/lib/message-settings';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { getSmsSettings, loadVariantStats, smsConfigured } from '@repo/sms';
import { SMS_RULES } from '@repo/sms/rules';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../../components/header';
import { SmsForm } from './sms-form';
import { WhatsappForm } from './whatsapp-form';

export const metadata: Metadata = {
  title: 'Messages — Kept',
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
    // Null until the text tables are migrated.
    loadVariantStats(database).catch(() => null),
  ]);
  const textsReady = smsConfigured();

  return (
    <>
      <Header
        pages={[{ title: 'Settings', url: '/settings' }]}
        page="Messages"
      />
      <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
        <div>
          <h1 className="font-semibold text-2xl tracking-tight">Messages</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground text-sm">
            What we say to a seller first. Short and friendly. Never a price.
          </p>
        </div>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">Texts to sellers</h2>
          <p className="mt-1 text-sm">
            {textsReady ? (
              <span className="text-emerald-700 dark:text-emerald-300">
                ✅ Set up. Texts go from the Kept number.
              </span>
            ) : (
              <span className="text-amber-700 dark:text-amber-300">
                ⏳ Not set up yet. Nothing is sent until the Twilio keys are
                added (docs/SMS.md).
              </span>
            )}
          </p>
          <p className="mt-1 mb-4 text-muted-foreground text-sm">
            Every text in and out shows on the seller’s card, under Messages.
            You can reply from there.
          </p>
          <SmsForm initial={sms} stats={stats} />
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">The rules every text follows</h2>
          <p className="mt-1 text-muted-foreground text-sm">
            Checked by code on every change, so they cannot drift. The assistant
            is also tested every Monday; a failure puts a card on your desk.
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {SMS_RULES.map((r) => (
              <li key={r.id}>✅ {r.text}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">WhatsApp button</h2>
          <p className="mt-1 mb-4 text-muted-foreground text-sm">
            The 💬 WhatsApp button on each pipeline card opens WhatsApp with
            this message ready. You can still change it there before you press
            Send.
          </p>
          <WhatsappForm initial={whatsapp} />
        </section>
      </div>
    </>
  );
};

export default MessagesSettingsPage;
