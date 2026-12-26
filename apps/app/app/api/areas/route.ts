import { placesLike } from '@/app/(authenticated)/settings/scouting/area-search';
import { isFounder } from '@repo/auth/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

/**
 * Places for the "Add an area" box, as you type. A route and not a server
 * action: actions run one after another, so typing would hold up a tap.
 */

const Query = z.string().trim().min(2).max(60);

export async function GET(request: Request) {
  if (!(await isFounder())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const q = Query.safeParse(new URL(request.url).searchParams.get('q'));
  return NextResponse.json({
    places: q.success ? await placesLike(q.data) : [],
  });
}
