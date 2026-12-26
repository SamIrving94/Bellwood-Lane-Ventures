'use server';

import { type ContactForm, checkContact, contactRow } from '@/lib/contacts';
import { Say } from '@/lib/say';
import { requireFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/** Adds somebody, or changes what we know about them. */
export async function saveContact(form: ContactForm, id?: string) {
  await requireFounder();
  const [wrong] = Object.values(checkContact(form));
  if (wrong) {
    throw new Say(wrong);
  }
  if (id) {
    const was = await database.contact.findUnique({
      where: { id },
      select: { tags: true },
    });
    if (!was) {
      throw new Say('They are not on the list any more.');
    }
    await database.contact.update({
      where: { id },
      data: contactRow(form, was.tags),
    });
  } else {
    await database.contact.create({ data: contactRow(form, []) });
  }
  revalidatePath('/outreach');
}
