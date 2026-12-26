'use server';

import { joinNotes, splitNotes } from '@/lib/card-notes';
import { Say } from '@/lib/say';
import {
  type SellerDetails,
  type SellerField,
  changedLine,
  checkSeller,
  sellerForm,
} from '@/lib/seller-form';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const text = z.string().max(20_000);
/** Only the boxes that were changed, so two people do not undo each other. */
const Changes = z
  .object({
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
  })
  .partial();

/** Which column each box fills. */
const COLUMN = {
  name: 'sellerName',
  phone: 'sellerPhone',
  email: 'sellerEmail',
  address: 'address',
  postcode: 'postcode',
  propertyType: 'propertyType',
  bedrooms: 'bedrooms',
  sellerType: 'sellerType',
  asking: 'askingPricePence',
  notes: 'notes',
} as const satisfies Record<SellerField, keyof SellerDetails>;

/** The property's own number was looked up for the old address. */
const NO_UPRN = {
  uprn: null,
  uprnConfidence: null,
  uprnSources: null,
  uprnReason: null,
  uprnCheckedAt: null,
};

/** Puts a seller's details right: a wrong number, a missing address. */
export async function editSeller(
  dealId: string,
  input: z.input<typeof Changes>
): Promise<void> {
  const { userId } = await requireFounder();
  const parsed = Changes.safeParse(input);
  if (!parsed.success) {
    throw new Say('One of those is far too long.');
  }
  const changes = parsed.data;
  const deal = await database.deal.findUnique({
    where: { id: dealId },
    select: {
      sellerName: true,
      sellerPhone: true,
      sellerEmail: true,
      address: true,
      postcode: true,
      propertyType: true,
      bedrooms: true,
      sellerType: true,
      askingPricePence: true,
      notes: true,
      enquiryLinks: { select: { quoteRequest: { select: { notes: true } } } },
    },
  });
  if (!deal) {
    throw new Say('That seller is no longer in the app.');
  }
  const split = splitNotes(
    deal.notes,
    deal.enquiryLinks.map((l) => l.quoteRequest.notes)
  );
  const { data, wrong } = checkSeller({
    ...sellerForm(deal, split.ours),
    ...changes,
  });

  const boxes = Object.keys(changes) as SellerField[];
  const problem = boxes.map((box) => wrong[box]).find(Boolean);
  if (problem) {
    throw new Say(problem);
  }
  const next = { ...data, notes: joinNotes(split, data.notes) };
  const changed = boxes
    .map((box) => COLUMN[box])
    .filter((column) => next[column] !== deal[column]);
  const said = changedLine(changed);
  if (!said) {
    return;
  }
  const moved = changed.includes('address') || changed.includes('postcode');
  await database.$transaction([
    database.deal.update({
      where: { id: dealId },
      data: {
        ...Object.fromEntries(changed.map((column) => [column, next[column]])),
        ...(moved ? NO_UPRN : {}),
      },
    }),
    database.dealActivity.create({
      data: { dealId, action: 'details_changed', detail: said, userId },
    }),
  ]);
  revalidatePath('/', 'layout');
}
