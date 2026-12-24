import { sendToSeller } from '@/app/actions/inbox/send';
import { cardStage, isClosed, nextLine } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { type SellerThread, loadSellerThread } from '@/lib/seller-thread';
import { threadDays } from '@/lib/seller-thread-items';
import { auth } from '@repo/auth/server';
import { database } from '@repo/database';
import { bareAddress } from '@repo/email/addresses';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '../../../components/header';
import {
  CallButton,
  DoneButton,
} from '../../../components/seller/seller-buttons';
import { Composer, type Way } from '../../../components/thread/composer';
import { ThreadFrame } from '../../../components/thread/thread-frame';

export const metadata: Metadata = {
  title: 'Messages — Kept',
};

export const dynamic = 'force-dynamic';

/** Text, email and WhatsApp, less the ones that cannot reach them. */
function waysToReach({ text, person }: SellerThread): Way[] {
  const ways: Way[] = [];
  if (text.ready) {
    ways.push('text');
  }
  if (bareAddress(person.email)) {
    ways.push('email');
  }
  if (person.whatsapp) {
    ways.push('whatsapp');
  }
  return ways;
}

/** The founders' WhatsApp link, split into who it is to and what it says. */
function whatsappOf({ person, card }: SellerThread) {
  if (!person.whatsapp) {
    return null;
  }
  const url = new URL(person.whatsapp);
  return {
    dealId: person.dealId,
    link: `${url.origin}${url.pathname}`,
    // It is an opening line, so only for somebody we have not spoken to.
    draft: card.status === 'new_lead' ? url.searchParams.get('text') : null,
  };
}

function noticeFor({ text }: SellerThread): string | null {
  if (text.stopped) {
    return 'They said STOP, so no more texts.';
  }
  return text.mode === 'assistant'
    ? 'Kept is answering their texts by itself. It stops when you write.'
    : null;
}

async function AgentLine({ thread }: { thread: SellerThread }) {
  const { agent } = thread;
  if (!agent) {
    return null;
  }
  const address = bareAddress(agent.email);
  const emails = address
    ? await database.emailMessage
        .count({ where: { counterparty: address } })
        .catch(() => 0)
    : 0;
  return (
    <p className="rounded-xl bg-secondary px-4 py-3 text-[15px]">
      {[agent.name, agent.firm].filter(Boolean).join(', ')} sent this for the
      owner, so messages here go to them.
      {address && emails > 0 && (
        <Link
          href={`/inbox/${encodeURIComponent(address)}`}
          className="mt-1 block text-primary underline underline-offset-4"
        >
          See every email with them
        </Link>
      )}
    </p>
  );
}

/**
 * One seller, one thread: every text, every email and every call, whichever
 * way it came (founder, 24 Dec 2026). Answer from here and they come off the
 * list on Home.
 */
const SellerThreadPage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ send?: string }>;
}) => {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }
  const [{ id }, { send }] = await Promise.all([params, searchParams]);
  const now = new Date();
  const needs = await loadNeedsYou();
  const need = needs.items.find((n) => n.card.id === id) ?? null;
  const thread = await loadSellerThread(id, {
    waiting: need?.kind === 'wrote',
    now,
  });
  if (!thread) {
    notFound();
  }
  // Opening the conversation is reading it. Answering is another matter:
  // they stay on the list until somebody does.
  if (thread.unread.length > 0) {
    await database.emailMessage
      .updateMany({
        where: { id: { in: thread.unread } },
        data: { readAt: now },
      })
      .catch(() => undefined);
  }

  const { card, person } = thread;
  const ways = waysToReach(thread);
  const start =
    ways.find((w) => w === send) ??
    ways.find((w) => w === thread.wroteBy) ??
    ways[0] ??
    'text';

  return (
    <>
      <div className="hidden md:block">
        <Header
          pages={[{ title: 'Inbox', url: '/inbox' }]}
          page={person.name}
        />
      </div>
      <ThreadFrame
        name={person.name}
        under={`${cardStage(card)} · ${card.address}`}
        href={`/deals/${id}`}
        action={<CallButton seller={person} main />}
        strip={
          <>
            <p className="min-w-0 flex-1 py-2 text-[15px] leading-snug">
              <b>Next:</b> {nextLine(card, need, now)}
            </p>
            {(need || !isClosed(card)) && (
              <div className="flex min-w-24 shrink-0">
                <DoneButton seller={person} />
              </div>
            )}
          </>
        }
        intro={<AgentLine thread={thread} />}
        days={threadDays(thread.items, now)}
        complete={thread.complete}
      >
        <Composer
          key={id}
          name={person.first ?? 'them'}
          ways={ways}
          start={start}
          count={thread.items.length}
          send={sendToSeller.bind(null, id)}
          emailTo={person.email}
          firstSubject={thread.subject.first ? thread.subject.text : null}
          whatsapp={whatsappOf(thread)}
          notice={noticeFor(thread)}
        />
      </ThreadFrame>
    </>
  );
};

export default SellerThreadPage;
