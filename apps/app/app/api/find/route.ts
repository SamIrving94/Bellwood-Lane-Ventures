import { findSellers, lastSellers } from '@/lib/find-seller';
import { auth, isFounder } from '@repo/auth/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * Sellers for the Find box, as you type, or the last few when nothing is
 * typed. A route and not a server action: actions run one after another, so a
 * slow search would hold up a tap. What was typed is a person's name or number,
 * so it is sent in the body: addresses end up in server logs.
 */

const Query = z.object({ q: z.string().trim().max(80) });

export async function POST(request: Request) {
  if (!(await isFounder())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const asked = Query.safeParse(await request.json().catch(() => null));
  if (!asked.success) {
    return NextResponse.json({ sellers: [] });
  }
  try {
    const { q } = asked.data;
    const sellers = q
      ? await findSellers(q, 8)
      : await lastSellers((await auth()).userId);
    return NextResponse.json({ sellers });
  } catch {
    // Never the search words here either.
    console.error('[find] the seller search failed');
    return NextResponse.json({ error: 'Search failed' }, { status: 503 });
  }
}
