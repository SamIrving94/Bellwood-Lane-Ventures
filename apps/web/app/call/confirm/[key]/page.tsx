// Our own page, from the text that asks one of us to say yes to a call. No
// sign-in, so it shows the least that is any use: first name, area, time.
// Opening it changes nothing: phones open links by themselves to preview.

import { CallFrame } from '@/components/call/frame';
import { callByKey, callOf } from '@repo/calendly/calls';
import { callTimeWords } from '@repo/calendly/slots';
import { database } from '@repo/database';
import { firstName } from '@repo/database/person-name';
import type { Metadata } from 'next';
import { Answer } from './answer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Confirm a call · Kept',
  robots: 'noindex',
  referrer: 'no-referrer',
};

const AREA = /^([A-Z]{1,2}\d[A-Z\d]?)\s*\d[A-Z]{2}$/i;

export default async function ConfirmCallPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const asked = await callByKey(database, decodeURIComponent(key));
  const call = asked && (await callOf(database, asked.dealId));
  if (!call || new Date(call.record.at) < new Date()) {
    return (
      <CallFrame title="Nothing to answer here">
        <p className="mt-4">
          This call was cancelled, moved or already answered. The app has the
          latest.
        </p>
      </CallFrame>
    );
  }
  const deal = await database.deal.findUnique({
    where: { id: call.dealId },
    select: { sellerName: true, postcode: true },
  });
  const name = firstName(deal?.sellerName) ?? 'A seller';
  const area = AREA.exec(deal?.postcode.trim() ?? '')?.[1]?.toUpperCase();
  const when = callTimeWords(new Date(call.record.at));
  const who = `${name}${area ? ` in ${area}` : ''}`;
  return (
    <CallFrame
      title={
        call.record.status === 'confirmed'
          ? `You ring ${name}: ${when}`
          : `Can you ring ${name} on ${when}?`
      }
    >
      <Answer
        linkKey={decodeURIComponent(key)}
        at={call.record.at}
        who={who}
        confirmed={call.record.status === 'confirmed'}
      />
    </CallFrame>
  );
}
