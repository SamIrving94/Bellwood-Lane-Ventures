'use server';

import { Say } from '@/lib/say';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/**
 * Founder triage on an unsold auction lot: "what are WE doing with it".
 *
 *   new        not looked at yet
 *   contacted  one of us has rung or written to the auctioneer
 *   passed     not for us
 *
 * Changes nothing outside our own database. Contacting the auctioneer is a
 * phone call or a note a founder writes; nothing is sent from here.
 */
export type UnsoldTriageStatus = 'new' | 'contacted' | 'passed';

const STATUSES: UnsoldTriageStatus[] = ['new', 'contacted', 'passed'];

export async function setUnsoldLotStatus(
  lotId: string,
  status: UnsoldTriageStatus
) {
  await requireFounder();
  if (!STATUSES.includes(status)) {
    throw new Say('That is not one of the choices.');
  }
  await database.unsoldAuctionLot.update({
    where: { id: lotId },
    data: { status },
  });
  revalidatePath('/auctions');
  return { ok: true };
}
