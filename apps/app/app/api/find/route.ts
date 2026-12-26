import { findSellers, lastSellers } from '@/lib/find-seller';
import { auth, isFounder } from '@repo/auth/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * Sellers for the Find box, as you type, or the last few when nothing is
 * typed. A route and not a server action: actions run one after another, so a
 * slow search would hold up a tap.
 */

const Query = z.string().trim().max(80);

export async function GET(request: Request) {
  if (!(await isFounder())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const q = Query.safeParse(new URL(request.url).searchParams.get('q') ?? '');
  if (!q.success) {
    return NextResponse.json({ sellers: [] });
  }
  try {
    const sellers = q.data
      ? await findSellers(q.data, 8)
      : await lastSellers((await auth()).userId);
    return NextResponse.json(
      { sellers },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    // Never the search words: they are a person's name or number.
    console.error('[find] the seller search failed');
    return NextResponse.json({ error: 'Search failed' }, { status: 503 });
  }
}
