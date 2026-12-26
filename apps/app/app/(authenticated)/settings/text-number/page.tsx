import { readablePhone } from '@/lib/seller-people';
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
import { Suspense } from 'react';
import { Checks } from '../../components/checks';
import { FoldRow } from '../../components/fold-row';
import { Page, Panel, Section, Stat } from '../../components/page-frame';
import { Bone } from '../../components/shell/bones';
import { CallsForm, ConnectButton, TestTextForm } from './forms';
import { apiBase, webhookUrls } from './urls';

export const metadata: Metadata = {
  title: 'Text number — Kept',
  description: 'The Kept number sellers text and call',
};

export const dynamic = 'force-dynamic';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Texts in the last 7 days. Null when they cannot be counted. */
async function weekCounts() {
  const createdAt = { gte: new Date(Date.now() - WEEK_MS) };
  try {
    const [sent, received, failed] = await Promise.all([
      database.smsMessage.count({
        where: { direction: 'outbound', createdAt },
      }),
      database.smsMessage.count({ where: { direction: 'inbound', createdAt } }),
      database.smsMessage.count({
        where: {
          direction: 'outbound',
          createdAt,
          status: { in: ['failed', 'undelivered'] },
        },
      }),
    ]);
    return { sent, received, failed };
  } catch {
    return null;
  }
}

/** Asks Twilio, the phone company behind the number. Takes a second or two. */
async function Working() {
  const config = smsConfig();
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER } =
    process.env;
  const want = webhookUrls(apiBase());
  const found = config ? await findTwilioNumber(config) : null;
  const number = found?.ok ? found.number : null;
  const linked = {
    texts: number?.smsUrl === want.smsUrl,
    calls: number?.voiceUrl === want.voiceUrl,
  };
  const checks = [
    {
      ok: Boolean(TWILIO_ACCOUNT_SID?.startsWith('AC')),
      title: 'Our Twilio account',
      fix: 'Add TWILIO_ACCOUNT_SID in Vercel, on bellwood-api and bellwood-app.',
    },
    {
      ok: Boolean(TWILIO_AUTH_TOKEN),
      title: 'The key to it',
      fix: 'Add TWILIO_AUTH_TOKEN in Vercel, on both, then deploy both again.',
    },
    {
      ok: Boolean(TWILIO_FROM_NUMBER),
      title: 'The Kept number',
      fix: 'Add TWILIO_FROM_NUMBER in Vercel, on both. It starts +447.',
    },
    {
      ok: Boolean(number),
      title: 'Twilio knows the number',
      fix:
        found && !found.ok
          ? `Twilio said: ${found.error}`
          : 'Put the three things above right first.',
    },
    {
      ok: linked.texts,
      title: 'Texts from sellers reach the app',
      fix: 'Tap “Connect the number” below.',
    },
    {
      ok: linked.calls,
      title: 'Calls from sellers reach the app',
      fix: 'Tap “Connect the number” below.',
    },
  ];
  const wrong = checks.filter((c) => !c.ok).length;
  return (
    <Panel flush>
      <FoldRow
        title={wrong === 0 ? 'The number is working' : 'It is not working'}
        status={
          wrong === 0
            ? 'Texts and calls both reach the app'
            : `${wrong} ${wrong === 1 ? 'thing' : 'things'} to put right`
        }
        look={wrong > 0}
        open={wrong > 0}
      >
        <div className="flex flex-col gap-5">
          <Checks checks={checks} />
          {config && <ConnectButton linked={linked.texts && linked.calls} />}
        </div>
      </FoldRow>
    </Panel>
  );
}

const TextNumberPage = async () => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [callRow, counts] = await Promise.all([
    database.setting
      .findUnique({ where: { key: CALL_SETTINGS_KEY } })
      .catch(() => null),
    weekCounts(),
  ]);
  const calls = parseCallSettings(callRow?.value);
  const from = process.env.TWILIO_FROM_NUMBER;
  return (
    <Page
      title="Text number"
      intro={
        <p>
          {from ? (
            <>
              <strong className="whitespace-nowrap font-semibold text-foreground">
                {readablePhone(from)}
              </strong>{' '}
              is the number sellers text and call.
            </>
          ) : (
            'The number sellers text and call.'
          )}{' '}
          The words we send are in{' '}
          <Link href="/settings/messages" className="font-medium text-link">
            Messages
          </Link>
          .
        </p>
      }
      back={{ title: 'Settings', url: '/settings' }}
      width="text"
      className="gap-8"
    >
      <Suspense
        fallback={
          <Panel className="flex min-h-[4.25rem] flex-col justify-center gap-2 py-3">
            <Bone className="h-4 w-44" />
            <Bone className="h-3.5 w-60" />
          </Panel>
        }
      >
        <Working />
      </Suspense>
      <Section
        title="When a seller rings"
        intro="Their call goes to this mobile, which shows the seller’s own number. If nobody answers in 25 seconds, they are asked to send a text."
      >
        <CallsForm
          initial={{
            forwardTo: calls.forwardTo ? readablePhone(calls.forwardTo) : '',
            forwardName: calls.forwardName ?? '',
            onlyInHours: calls.onlyInHours,
          }}
        />
      </Section>
      {counts && (
        <Section title="Texts in the last 7 days">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(8.5rem,100%),1fr))] gap-3">
            <Stat label="Sent" value={counts.sent} />
            <Stat label="Replies" value={counts.received} />
            <Stat label="Did not arrive" value={counts.failed} />
          </div>
        </Section>
      )}
      <Section
        title="Send a test"
        intro="To your own phone, to see that it really sends."
      >
        <TestTextForm />
      </Section>
    </Page>
  );
};

export default TextNumberPage;
