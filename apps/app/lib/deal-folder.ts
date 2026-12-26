import 'server-only';

import type { DealStatus } from '@repo/database/generated/client';
import { ensureDealFolder } from '@repo/google';
import { log } from '@repo/observability/log';

/** From the viewing onwards a seller's card collects paperwork. */
const COLLECTS_PAPERWORK = new Set<DealStatus>([
  'valuation',
  'offer_made',
  'under_offer',
  'exchanged',
]);

/**
 * Its folder in Google Drive (Photos, Legal, Offer, Comps). Skips when Google
 * is not connected, and never gets in the way of moving the card.
 */
export async function giveItAFolder(
  dealId: string,
  status: DealStatus
): Promise<void> {
  if (!COLLECTS_PAPERWORK.has(status)) {
    return;
  }
  await ensureDealFolder(dealId).catch((err) => {
    log.warn('deal drive folder failed', {
      dealId,
      error: err instanceof Error ? err.message : String(err),
    });
  });
}
