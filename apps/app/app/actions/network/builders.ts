'use server';

import { type BuilderForm, builderRow, checkBuilder } from '@/lib/builders';
import { Say } from '@/lib/say';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/** Adds a builder, or changes what we know about one. */
export async function saveBuilder(
  form: BuilderForm,
  working: boolean,
  id?: string
) {
  await requireFounder();
  const [wrong] = Object.values(checkBuilder(form));
  if (wrong) {
    throw new Say(wrong);
  }
  const row = { ...builderRow(form), active: working };
  const same = await database.fieldPartner.findUnique({
    where: { email: row.email },
    select: { id: true, name: true },
  });
  if (same && same.id !== id) {
    throw new Say(`${same.name} already has that email address.`);
  }
  if (id) {
    const { count } = await database.fieldPartner.updateMany({
      where: { id },
      data: row,
    });
    if (count === 0) {
      throw new Say('They are not on the list any more.');
    }
  } else {
    await database.fieldPartner.create({ data: row });
  }
  revalidatePath('/network');
}
