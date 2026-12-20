import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import {
  CALL_SETTINGS_KEY,
  findTwilioNumber,
  parseCallSettings,
  smsConfig,
} from '@repo/sms';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '../../components/header';
import { CallsForm, ConnectButton, TestTextForm } from './forms';
import { apiBase, webhookUrls } from './urls';

export const metadata: Metadata = {
  title: 'Text number — Kept',
  description: 'The Kept number sellers text and call',
};

export const dynamic = 'force-dynamic';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Text counts for the last 7 days. Null until the text tables exist. */
async function weekCounts() {
  const since = new Date(Date.now() - WEEK_MS);
  try {
    const [sent, received, failed] = await Promise.all([
      database.smsMessage.count({
        where: { direction: 'outbound', createdAt: { gte: since } },
      }),
      database.smsMessage.count({
        where: { direction: 'inbound', createdAt: { gte: since } },
      }),
      database.smsMessage.count({
        where: {
          direction: 'outbound',
          createdAt: { gte: since },
          status: { in: ['failed', 'undelivered'] },
        },
      }),
    ]);
    return { sent, received, failed };
  } catch {
    return null;
  }
}

function Check({
  ok,
  label,
  fix,
}: { ok: boolean; label: string; fix?: string }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden>{ok ? '✅' : '❌'}</span>
      <span>
        {label}
        {!ok && fix ? (
          <span className="block text-muted-foreground text-xs">{fix}</span>
        ) : null}
      </span>
    </li>
  );
}

const TextNumberPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const config = smsConfig();
  const env = process.env;
  const base = apiBase();
  const want = webhookUrls(base);
  const [callRow, counts, found] = await Promise.all([
    database.setting
      .findUnique({ where: { key: CALL_SETTINGS_KEY } })
      .catch(() => null),
    weekCounts(),
    config ? findTwilioNumber(config) : Promise.resolve(null),
  ]);
  const calls = parseCallSettings(callRow?.value);
  const number = found?.ok ? found.number : null;
  const textsLinked = number?.smsUrl === want.smsUrl;
  const callsLinked = number?.voiceUrl === want.voiceUrl;

  return (
    <>
      <Header
        pages={[{ title: 'Settings', url: '/settings' }]}
        page="Text number"
      />
      <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
        <div>
          <h1 className="font-semibold text-2xl tracking-tight">Text number</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground text-sm">
            The Kept number sellers text and call
            {env.TWILIO_FROM_NUMBER ? (
              <>
                : <strong>{env.TWILIO_FROM_NUMBER}</strong>
              </>
            ) : null}
            . Everything about it, in one place. The words we send live in{' '}
            <Link href="/settings/messages" className="underline">
              Messages
            </Link>
            .
          </p>
        </div>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">Is it all working?</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <Check
              ok={Boolean(env.TWILIO_ACCOUNT_SID?.startsWith('AC'))}
              label="Twilio account ID"
              fix="Add TWILIO_ACCOUNT_SID in Vercel, on bellwood-api and bellwood-app."
            />
            <Check
              ok={Boolean(env.TWILIO_AUTH_TOKEN)}
              label="Twilio secret key (Auth Token)"
              fix="Add TWILIO_AUTH_TOKEN in Vercel, on bellwood-api and bellwood-app, then redeploy both."
            />
            <Check
              ok={Boolean(env.TWILIO_FROM_NUMBER)}
              label="The Kept number"
              fix="Add TWILIO_FROM_NUMBER (+447…) in Vercel, on both."
            />
            <Check
              ok={Boolean(number)}
              label="Twilio knows this number"
              fix={
                found && !found.ok
                  ? `Twilio said: ${found.error}`
                  : 'Fill in the three keys above first.'
              }
            />
            <Check
              ok={textsLinked}
              label="Seller texts come to the app"
              fix="Tap “Connect the number” below."
            />
            <Check
              ok={callsLinked}
              label="Seller calls come to the app"
              fix="Tap “Connect the number” below."
            />
            <Check
              ok={counts !== null}
              label="Database ready for texts"
              fix="Run pnpm migrate:add-only once."
            />
          </ul>
          {config ? (
            <div className="mt-4">
              <ConnectButton linked={textsLinked && callsLinked} />
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">Calls to this number</h2>
          <p className="mt-1 mb-4 text-muted-foreground text-sm">
            When a seller rings, their call goes to this mobile. Your phone
            shows the seller’s own number. No answer in 25 seconds, or no one
            set: they hear “please text us, we’ll reply within 24 hours”.
          </p>
          <CallsForm
            initial={{
              forwardTo: calls.forwardTo ?? '',
              forwardName: calls.forwardName ?? '',
              onlyInHours: calls.onlyInHours,
            }}
          />
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">Last 7 days</h2>
          {counts ? (
            <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-muted-foreground text-xs">Sent</dt>
                <dd className="font-semibold text-xl">{counts.sent}</dd>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-muted-foreground text-xs">Replies</dt>
                <dd className="font-semibold text-xl">{counts.received}</dd>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dt className="text-muted-foreground text-xs">Didn’t arrive</dt>
                <dd className="font-semibold text-xl">{counts.failed}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-muted-foreground text-sm">
              Shows once the database is ready.
            </p>
          )}
        </section>

        <section className="rounded-xl border p-5">
          <h2 className="font-medium">Send a test text</h2>
          <p className="mt-1 mb-4 text-muted-foreground text-sm">
            To your own phone, to check it really sends.
          </p>
          <TestTextForm disabled={!config} />
        </section>
      </div>
    </>
  );
};

export default TextNumberPage;
