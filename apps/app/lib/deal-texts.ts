import { database } from '@repo/database';
import { smsConfigured, ukMobileE164 } from '@repo/sms';
import type { EmailCardData } from './deal-emails';

/**
 * One conversation per seller on the card: every text in and out, with the
 * deal's emails woven in by time, oldest first like a chat. Null when the
 * text tables are not migrated yet, so the page never depends on them.
 */

export type ChatItem =
  | {
      kind: 'text';
      id: string;
      at: string;
      direction: 'inbound' | 'outbound';
      author: string;
      body: string;
      status: string;
      error: string | null;
    }
  | {
      kind: 'email';
      id: string;
      at: string;
      direction: 'inbound' | 'outbound';
      subject: string;
      body: string;
    };

export type DealChat = {
  items: ChatItem[];
  /** A UK mobile we can text, or null (none, or a landline). */
  phone: string | null;
  mode: string | null;
  handoverReason: string | null;
  facts: Record<string, string | null> | null;
  configured: boolean;
};

export async function loadDealChat(input: {
  dealId: string;
  sellerPhone: string | null;
  emails: EmailCardData[] | null;
}): Promise<DealChat | null> {
  const phone = ukMobileE164(input.sellerPhone);
  try {
    const thread = await database.smsThread.findFirst({
      where: phone
        ? { OR: [{ dealId: input.dealId }, { phone }] }
        : { dealId: input.dealId },
      orderBy: { updatedAt: 'desc' },
    });
    const texts = thread
      ? await database.smsMessage.findMany({
          where: { threadId: thread.id },
          orderBy: { createdAt: 'asc' },
          take: 200,
        })
      : [];
    const items: ChatItem[] = [
      ...texts.map(
        (t): ChatItem => ({
          kind: 'text',
          id: t.id,
          at: t.createdAt.toISOString(),
          direction: t.direction === 'inbound' ? 'inbound' : 'outbound',
          author: t.author,
          body: t.body,
          status: t.status,
          error: t.error,
        })
      ),
      ...(input.emails ?? []).map(
        (e): ChatItem => ({
          kind: 'email',
          id: e.id,
          at: e.sentAt,
          direction: e.direction === 'inbound' ? 'inbound' : 'outbound',
          subject: e.subject,
          body: (e.replyText ?? e.bodyText).slice(0, 400),
        })
      ),
    ].sort((a, b) => a.at.localeCompare(b.at));
    return {
      items,
      phone,
      mode: thread?.mode ?? null,
      handoverReason: thread?.handoverReason ?? null,
      facts: (thread?.facts as Record<string, string | null> | null) ?? null,
      configured: smsConfigured(),
    };
  } catch (err) {
    console.warn('[deal-texts] text tables unavailable', err);
    return null;
  }
}
