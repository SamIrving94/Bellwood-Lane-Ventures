import { threadPath } from '@/lib/seller-people';
import type { SellerThread } from '@/lib/seller-thread';
import { type ThreadItem, threadDays } from '@/lib/seller-thread-items';
import { ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import { ThreadView } from '../../components/thread/thread-view';
import { AssistantSwitch } from './assistant-switch';

/**
 * The end of the conversation on the card: the last few messages and what
 * the texts have told us. The whole thread, and the box to answer in, is one
 * tap away. Old links to #texts still land here.
 */

const LAST = 3;

const MODE: Record<string, string> = {
  assistant: 'Kept is answering their texts by itself.',
  person: 'You are answering their texts.',
  done: 'The text assistant has finished. Over to you.',
  opted_out: 'They said STOP, so no more texts.',
};

const FACT_LABELS: Record<string, string> = {
  address: 'Address',
  postcode: 'Postcode',
  reason: 'Selling because',
  fullName: 'Full name',
  email: 'Email',
  callTime: 'Good time to call',
};

function Facts({ facts }: { facts: Record<string, string | null> }) {
  const known = Object.entries(facts).filter(([, v]) => v);
  if (known.length === 0) {
    return null;
  }
  return (
    <dl className="mt-3 grid gap-x-4 gap-y-2 rounded-xl bg-secondary p-4 sm:grid-cols-2">
      {known.map(([key, value]) => (
        <div key={key}>
          <dt className="text-muted-foreground text-sm">
            {FACT_LABELS[key] ?? key}
          </dt>
          <dd className="break-words font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const isMessage = (item: ThreadItem) => item.kind === 'message';

export function MessagesPanel({
  thread,
  now,
}: { thread: SellerThread; now: Date }) {
  const { text, person } = thread;
  const messages = thread.items.filter(isMessage);
  const mode = text.mode ? MODE[text.mode] : null;
  const why = text.mode === 'person' ? text.reason : null;
  return (
    <section
      id="texts"
      className="scroll-mt-4 rounded-xl border bg-card p-4 sm:p-5"
    >
      <h2 className="font-semibold text-lg">Messages</h2>
      {mode && (
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="min-w-0 flex-1 text-[15px] text-muted-foreground">
            {mode} {why}
          </p>
          {(text.mode === 'assistant' || text.mode === 'person') && (
            <AssistantSwitch
              dealId={person.dealId}
              on={text.mode === 'assistant'}
            />
          )}
        </div>
      )}
      <Facts facts={text.facts} />
      <div className="mt-4">
        {messages.length > 0 ? (
          <ThreadView days={threadDays(messages.slice(-LAST), now)} path="" />
        ) : (
          <p className="text-base text-muted-foreground">
            No texts or emails yet.
          </p>
        )}
      </div>
      <Link
        href={threadPath(person.dealId)}
        className="mt-4 flex min-h-12 items-center justify-center gap-1 rounded-xl border bg-background px-4 font-semibold hover:bg-accent"
      >
        {messages.length > LAST
          ? `Open all ${messages.length} messages`
          : 'Open the messages'}
        <ChevronRightIcon aria-hidden className="h-5 w-5" />
      </Link>
    </section>
  );
}
