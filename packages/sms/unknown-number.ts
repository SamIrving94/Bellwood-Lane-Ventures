import type { PrismaClient } from '@repo/database/generated/client';
import {
  ADDRESS_NOT_GIVEN,
  moveNewCardToTalking,
} from '@repo/database/pipeline';
import { fillCard } from './conversation';
import type { SmsFacts } from './rules';

/**
 * A text from a number that is on no card: a seller's other phone, a
 * partner, a wrong number. Until 24 Dec 2026 these showed on no page.
 *
 * A PERSON says whose it is. Nothing here matches or guesses: a seller's
 * words on the wrong card is a privacy problem. Nothing here sends a text.
 */

type Db = PrismaClient;

const GONE = 'That conversation is gone.';

/** On no card, or on one that has been deleted. */
async function unfiledThread(db: Db, threadId: string) {
  const thread = await db.smsThread.findUnique({ where: { id: threadId } });
  if (!thread) {
    throw new Error(GONE);
  }
  const card = thread.dealId
    ? await db.deal.findUnique({
        where: { id: thread.dealId },
        select: { id: true },
      })
    : null;
  if (card) {
    throw new Error('Somebody has already put this number on a card.');
  }
  return thread;
}

/**
 * Put the conversation on this seller's card. Fills the card's gaps (phone,
 * name, address) and never overwrites. The seller stays on the list as
 * waiting: saying whose text it is does not answer it.
 */
export async function fileNumber(
  db: Db,
  input: { threadId: string; dealId: string; userId: string }
): Promise<void> {
  const { threadId, dealId, userId } = input;
  const thread = await unfiledThread(db, threadId);
  const deal = await db.deal.findUnique({
    where: { id: dealId },
    select: { sellerPhone: true },
  });
  if (!deal) {
    throw new Error('That card is gone.');
  }
  if (!deal.sellerPhone?.trim()) {
    await db.deal.update({
      where: { id: dealId },
      data: { sellerPhone: thread.phone },
    });
  }
  await fillCard(db, dealId, (thread.facts ?? {}) as SmsFacts);

  // One of us may have answered before saying whose it was. Copied to the
  // card's log, or the seller would look unanswered.
  const answer = await db.smsMessage.findFirst({
    where: {
      threadId,
      author: 'person',
      status: { notIn: ['failed', 'blocked', 'undelivered'] },
      ...(thread.lastInboundAt
        ? { createdAt: { gte: thread.lastInboundAt } }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: { userId: true, createdAt: true },
  });
  if (answer) {
    await db.dealActivity.create({
      data: {
        dealId,
        action: 'contact',
        detail: 'Text sent',
        userId: answer.userId,
        createdAt: answer.createdAt,
      },
    });
  }
  await db.dealActivity.create({
    data: {
      dealId,
      action: 'texts_filed',
      detail: `Texts from ${thread.phone} put on this card`,
      userId,
    },
  });
  await db.smsMessage.updateMany({ where: { threadId }, data: { dealId } });
  // Last: until this line the number still shows as unknown, so a failure
  // above is seen and can be tried again.
  await db.smsThread.update({ where: { id: threadId }, data: { dealId } });
  await moveNewCardToTalking(db, dealId, 'they texted us');
}

/** A new seller who texted first. Their card starts at Talking. */
export async function sellerFromNumber(
  db: Db,
  input: { threadId: string; name: string | null; userId: string }
): Promise<string> {
  const { threadId, name, userId } = input;
  const thread = await unfiledThread(db, threadId);
  const deal = await db.deal.create({
    data: {
      address: ADDRESS_NOT_GIVEN,
      postcode: '',
      propertyType: 'unknown',
      source: 'manual',
      status: 'contacted',
      sellerName: name?.trim() || null,
      sellerPhone: thread.phone,
      notes: 'They texted the Kept number.',
    },
    select: { id: true },
  });
  await db.dealActivity.create({
    data: {
      dealId: deal.id,
      action: 'deal_created',
      detail: 'New seller, from a text to the Kept number.',
      userId,
    },
  });
  await fileNumber(db, { threadId, dealId: deal.id, userId });
  return deal.id;
}

/**
 * "Not a seller": off the list and out of the Inbox. Nothing is deleted, and
 * it comes back by itself if they text again (handleInbound). `hide: false`
 * is the Undo.
 */
export async function hideNumber(
  db: Db,
  input: { threadId: string; hide: boolean }
): Promise<void> {
  const thread = await unfiledThread(db, input.threadId);
  let mode = 'ignored';
  if (!input.hide) {
    mode = thread.optedOutAt ? 'opted_out' : 'person';
  }
  await db.smsThread.update({ where: { id: thread.id }, data: { mode } });
}
