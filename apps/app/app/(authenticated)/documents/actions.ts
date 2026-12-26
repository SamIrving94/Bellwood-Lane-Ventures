'use server';

import { Say } from '@/lib/say';
import { getFounderSession } from '@repo/auth/server';
import { database } from '@repo/database';
import { revalidatePath } from 'next/cache';

/** Takes out what was read. We never kept the PDF itself. */
export async function removeDocument(id: string) {
  if (!(await getFounderSession())) {
    throw new Say('Your sign-in has run out. Sign in again.');
  }
  await database.documentExtract.deleteMany({ where: { id } });
  revalidatePath('/documents');
  return { ok: true as const };
}
