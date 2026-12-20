import { getWhatsappTemplate } from '@/lib/message-settings';
import { auth } from '@repo/auth/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '../../components/header';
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
  const whatsapp = await getWhatsappTemplate();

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
