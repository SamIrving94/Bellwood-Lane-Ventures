import type { PrismaClient } from '@repo/database/generated/client';

/**
 * To-dos that say what a seller's own card already says: a new lead, a
 * reply, a booked call. The seller is on the "who needs you" list, so the
 * to-do is a second copy of the same job. Home leaves the copy out, and
 * dealing with the seller ticks it off.
 */

type Todo = { id: string; dealId: string | null; metadata: unknown };

type Meta = {
  sourceType?: unknown;
  source?: unknown;
  workflow?: unknown;
  metaLeadId?: unknown;
  inviteeName?: unknown;
  quoteRequestId?: unknown;
  dealId?: unknown;
};

const text = (v: unknown): string | null => (typeof v === 'string' ? v : null);

function readMeta(metadata: unknown): Meta {
  return metadata && typeof metadata === 'object' ? (metadata as Meta) : {};
}

/** Whether this to-do is about a seller's own message, call or arrival. */
function isAboutSeller(meta: Meta): boolean {
  return (
    meta.sourceType === 'email_inbound' ||
    text(meta.metaLeadId) !== null ||
    // Calls booked or cancelled: Google's booking page, then Calendly.
    meta.source === 'google_calendar' ||
    text(meta.inviteeName) !== null ||
    // A message typed on the seller's own tracking page.
    meta.workflow === 'vendor_reply_triage'
  );
}

type Db = Pick<PrismaClient, 'founderAction' | 'quoteDealLink'>;

/** Which of these to-dos repeat a seller who has a card, and which card. */
export async function sellerCopies(
  db: Pick<PrismaClient, 'quoteDealLink'>,
  todos: Todo[]
): Promise<Map<string, string>> {
  const about = todos
    .map((t) => ({ ...t, meta: readMeta(t.metadata) }))
    .filter((t) => isAboutSeller(t.meta));
  const quoteIds = about
    .map((t) => text(t.meta.quoteRequestId))
    .filter((id): id is string => id !== null);
  const links =
    quoteIds.length > 0
      ? await db.quoteDealLink.findMany({
          where: { quoteRequestId: { in: quoteIds } },
          select: { quoteRequestId: true, dealId: true },
        })
      : [];
  const dealOf = new Map(links.map((l) => [l.quoteRequestId, l.dealId]));
  const out = new Map<string, string>();
  for (const t of about) {
    const dealId =
      t.dealId ??
      text(t.meta.dealId) ??
      dealOf.get(text(t.meta.quoteRequestId) ?? '');
    if (dealId) {
      out.set(t.id, dealId);
    }
  }
  return out;
}

/** This seller's open copies. Empty on a failed read: never blocks a tap. */
export async function openSellerTodos(
  db: Db,
  dealId: string
): Promise<string[]> {
  try {
    const links = await db.quoteDealLink.findMany({
      where: { dealId },
      select: { quoteRequestId: true },
    });
    const todos = await db.founderAction.findMany({
      where: {
        status: { in: ['pending', 'in_progress'] },
        type: 'general',
        OR: [
          { dealId },
          ...links.map((l) => ({
            metadata: { path: ['quoteRequestId'], equals: l.quoteRequestId },
          })),
        ],
      },
      select: { id: true, metadata: true },
    });
    return todos
      .filter((t) => isAboutSeller(readMeta(t.metadata)))
      .map((t) => t.id);
  } catch (err) {
    console.warn('[seller-todos] could not read', err);
    return [];
  }
}
