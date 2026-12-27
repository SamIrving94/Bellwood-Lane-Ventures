import {
  CALL_NOTES_FEATURE,
  MOST_SAID,
  callNotesPrompt,
  callNotesSchema,
  checkCallNotes,
} from '@/lib/call-notes';
import { sellerForm } from '@/lib/seller-form';
import { callClaudeForObject } from '@repo/ai/claude';
import { isFounder } from '@repo/auth/server';
import { database } from '@repo/database';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * What was said about a call, written up (lib/call-notes.ts). It saves
 * nothing: the person who spoke looks at it first. What was said is about a
 * person, so it is never logged.
 */

export const maxDuration = 60;

const Asked = z.object({
  dealId: z.string().min(1).max(60),
  said: z.string().trim().min(1).max(MOST_SAID),
});

export async function POST(request: Request) {
  if (!(await isFounder())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const asked = Asked.safeParse(await request.json().catch(() => null));
  if (!asked.success) {
    return NextResponse.json({ error: 'Nothing to write up' }, { status: 400 });
  }
  const { dealId, said } = asked.data;
  try {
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
      },
    });
    if (!deal) {
      return NextResponse.json({ error: 'No such seller' }, { status: 404 });
    }
    const now = new Date();
    const read = await callClaudeForObject({
      ...callNotesPrompt(said, now),
      schema: callNotesSchema,
      feature: CALL_NOTES_FEATURE,
      maxTokens: 1500,
      temperature: 0,
      totalBudgetMs: 45_000,
    });
    if (!read) {
      return NextResponse.json({ error: 'Not written up' }, { status: 502 });
    }
    return NextResponse.json(
      checkCallNotes(read, said, sellerForm(deal, ''), now)
    );
  } catch (err) {
    console.error('[call-notes] failed', {
      dealId,
      why: err instanceof Error ? err.name : 'unknown',
    });
    return NextResponse.json({ error: 'Not written up' }, { status: 503 });
  }
}
