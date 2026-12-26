'use server';

import { env } from '@/env';
import { Say } from '@/lib/say';
import { requireFounder } from '@repo/auth/server';
import { revalidatePath } from 'next/cache';

type PasteInput = {
  rawText: string;
  groupName?: string;
  senderName?: string;
  source?: 'paste' | 'share_sheet';
};

type PasteResult = {
  intakeId: string;
  scoutLeadId: string | null;
  founderActionId: string | null;
  parseStatus: string;
};

export async function pasteWhatsAppMessage(
  input: PasteInput
): Promise<PasteResult> {
  await requireFounder();

  const rawText = input.rawText?.trim();
  if (!rawText) throw new Say('Paste the message first.');

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const key = env.PAPERCLIP_API_KEY;
  if (!apiUrl) {
    throw new Say('Not set up yet: NEXT_PUBLIC_API_URL is missing on Vercel.');
  }
  if (!key) {
    throw new Say('Not set up yet: PAPERCLIP_API_KEY is missing on Vercel.');
  }

  const res = await fetch(`${apiUrl}/agents/intake/whatsapp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      source: input.source ?? 'paste',
      rawText,
      groupName: input.groupName,
      senderName: input.senderName,
      receivedAt: new Date().toISOString(),
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Say(`That was not saved. The server said ${res.status}.`);
  }

  const data = (await res.json()) as PasteResult;

  revalidatePath('/intake');
  revalidatePath('/leads');
  revalidatePath('/actions');

  return data;
}
