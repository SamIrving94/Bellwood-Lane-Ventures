import { sendToSeller } from '@/app/actions/inbox/send';
import { cardStage, isClosed, nextLine } from '@/lib/needs-you';
import { loadNeedsYou } from '@/lib/needs-you-queries';
import { threadPath } from '@/lib/seller-people';
import { type SellerThread, loadSellerThread } from '@/lib/seller-thread';
import { ourLatest, threadDays } from '@/lib/seller-thread-items';
import { database } from '@repo/database';
import { bareAddress } from '@repo/email/addresses';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { PersonBar } from '../person/person-bar';
import { CallButton } from '../seller/seller-buttons';
import { AssistantNotice } from './assistant-notice';
import { Composer } from './composer';
import type { Way } from './drafts';
import { NextStrip } from './next-strip';
import type { Sending } from './outgoing';
import { ThreadFrame } from './thread-frame';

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
  // A note reaches nobody, so it always works.
  ways.push('note');
  return ways;
}

/** The founders' WhatsApp link, split into who it is to and what it says. */
function whatsappOf({ person, card }: SellerThread) {
  if (!person.whatsapp) {
    return null;
  }
  const url = new URL(person.whatsapp);
  return {
    seller: person,
    link: `${url.origin}${url.pathname}`,
    // It is an opening line, so only for somebody we have not spoken to.
    draft: card.status === 'new_lead' ? url.searchParams.get('text') : null,
  };
}

/** What one of us did ourselves needs no explaining back to us. */
const OUR_DOING = new Set(['You took over.', 'Paused by you.']);

/** Above the box, when who is answering is not plain. */
function noticeFor({ text, person }: SellerThread): ReactNode {
  if (person.stopped) {
    return `${person.stopped} Ring them, or send an email.`;
  }
  const on = text.mode === 'assistant';
  const handedOver =
    text.mode === 'person' && text.reason && !OUR_DOING.has(text.reason);
  return on || handedOver ? (
    <AssistantNotice dealId={person.dealId} on={on} reason={text.reason} />
  ) : null;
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
    <p className="rounded-2xl bg-secondary/60 px-4 py-3 text-sm">
      {[agent.name, agent.firm].filter(Boolean).join(', ')} sent this for the
      owner, so messages here go to them.
      {address && emails > 0 && (
        <Link
          href={`/inbox/${encodeURIComponent(address)}`}
          className="-mb-1 block w-fit py-2 font-medium text-link"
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
 * list on Home. It is a page of its own in the Inbox and on a phone. On a
 * computer it also stands beside what we know, and there the bar and what
 * happens next are already on the page.
 */
export async function SellerConversation({
  id,
  beside = false,
}: { id: string; beside?: boolean }) {
  const now = new Date();
  const needs = await loadNeedsYou();
  const need = needs.items.find((n) => n.card.id === id) ?? null;
  const thread = await loadSellerThread(id, need, now);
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
  const next = nextLine(card, need, now);
  const sending: Sending = {
    path: threadPath(id),
    landed: ourLatest(thread.items),
    send: sendToSeller.bind(null, id),
  };

  return (
    <ThreadFrame
      beside={beside}
      bar={
        !beside && (
          <PersonBar
            dealId={id}
            tab="messages"
            name={person.name}
            under={`${cardStage(card)} · ${card.address}`}
            action={<CallButton seller={person} main inBar />}
          />
        )
      }
      intro={thread.agent && <AgentLine thread={thread} />}
      days={threadDays(thread.items, now)}
      sending={sending}
      after={
        !beside &&
        (need || !isClosed(card)) && (
          <NextStrip
            key={next}
            seller={person}
            next={next}
            waiting={need !== null}
          />
        )
      }
      complete={thread.complete}
    >
      <Composer
        key={id}
        beside={beside}
        sending={sending}
        name={person.first ?? 'them'}
        ways={ways}
        start={ways.find((w) => w === thread.wroteBy) ?? ways[0]}
        emailTo={person.email}
        firstSubject={thread.subject.first ? thread.subject.text : null}
        whatsapp={whatsappOf(thread)}
        notice={noticeFor(thread)}
      />
    </ThreadFrame>
  );
}
