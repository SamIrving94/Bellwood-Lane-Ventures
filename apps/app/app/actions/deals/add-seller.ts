'use server';

import { cardStage } from '@/lib/needs-you';
import { NEED_CARD, live, toNeedCard } from '@/lib/needs-you-queries';
import { Say } from '@/lib/say';
import { type SellerForm, checkSeller, someoneToFind } from '@/lib/seller-form';
import { cardName } from '@/lib/seller-people';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import type { SellerType } from '@repo/database/generated/client';
import { phoneKey } from '@repo/sms';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const text = z.string().max(20_000);
const Form = z.object({
  name: text,
  phone: text,
  email: text,
  address: text,
  postcode: text,
  propertyType: text,
  bedrooms: text,
  sellerType: text,
  asking: text,
  notes: text,
}) satisfies z.ZodType<SellerForm>;

export type Added =
  | { id: string }
  /** Somebody on the board already has this number or email. */
  | { same: { id: string; name: string; stage: string } };

/** Puts a seller on the board by hand: somebody who rang, or was passed on. */
export async function addSeller(
  input: SellerForm,
  /** They have seen the card with the same number and want both. */
  anyway = false
): Promise<Added> {
  const { userId } = await requireFounder();
  const parsed = Form.safeParse(input);
  if (!parsed.success) {
    throw new Say('One of those is far too long.');
  }
  const form = parsed.data;
  const { data, wrong } = checkSeller(form);
  const problem = Object.values(wrong)[0] ?? someoneToFind(form);
  if (problem) {
    throw new Say(problem);
  }

  if (!anyway && (data.sellerPhone || data.sellerEmail)) {
    const cards = await database.deal.findMany({
      where: live,
      select: NEED_CARD,
    });
    const phone = phoneKey(data.sellerPhone);
    const same = cards.find(
      (c) =>
        (phone && phoneKey(c.sellerPhone) === phone) ||
        (data.sellerEmail &&
          c.sellerEmail?.trim().toLowerCase() === data.sellerEmail)
    );
    if (same) {
      return {
        same: {
          id: same.id,
          name: cardName(same),
          stage: cardStage(toNeedCard(same)),
        },
      };
    }
  }

  const deal = await database.deal.create({
    data: {
      ...data,
      sellerType: data.sellerType as SellerType,
      notes: data.notes || null,
      source: 'manual',
      activities: {
        create: { action: 'deal_created', detail: 'Added by hand', userId },
      },
    },
    select: { id: true },
  });
  revalidatePath('/', 'layout');
  return { id: deal.id };
}
