import type { PrismaClient } from './generated/client';

/**
 * The seller's own secret link: /track/<token> and /call/<token>. One for
 * each enquiry or card, made the first time it is needed. The client is
 * passed in, as in pipeline.ts.
 */

const BYTES = 18;

export async function ensureTrackToken(
  db: Pick<PrismaClient, 'trackToken'>,
  input: { dealId?: string; quoteRequestId?: string }
): Promise<{ token: string }> {
  const { dealId, quoteRequestId } = input;
  const existing = await db.trackToken.findFirst({
    where: dealId ? { dealId } : { quoteRequestId },
    select: { token: true },
  });
  if (existing) {
    return existing;
  }
  const token = Buffer.from(
    crypto.getRandomValues(new Uint8Array(BYTES))
  ).toString('base64url');
  return await db.trackToken.create({
    data: { token, dealId, quoteRequestId },
    select: { token: true },
  });
}
