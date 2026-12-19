import { env } from '@/env';
import { database } from '@repo/database';
import {
  OPEN_QUOTE_STATUSES,
  ensureDealForQuote,
} from '@repo/database/pipeline';
import { NextResponse } from 'next/server';
import { summariseChangedCards } from '../_lib/card-summary';
import { recordCronHeartbeat } from '../_lib/heartbeat';

/**
 * /cron/pipeline-sync — every 30 minutes.
 *
 * One pipeline (founder, 5 Dec 2026): every enquiry gets a pipeline card.
 * The web quote route and the Meta lead ingest make the card the moment an
 * enquiry arrives; this is the safety net for any they missed (an error, an
 * enquiry from the agent portal or the plugin, or the hours before the
 * QuoteDealLink table was migrated). Idempotent: an enquiry that already
 * has its card is skipped.
 *
 * Looks back 14 days. Older open enquiries go in once, by hand, with the
 * backfill script (scripts/pipeline-backfill.mts), which has a dry run.
 *
 * Contacts nobody. A card is a to-do for a person.
 *
 * Then it refreshes the one-line read on cards that changed (feature
 * `pipeline_card_summary`, display-only; see _lib/card-summary.ts).
 */

export const maxDuration = 300;

const LOOKBACK_DAYS = 14;
const MAX_PER_RUN = 50;

async function handle(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 3600_000);
  let pending: { id: string }[];
  try {
    pending = await database.quoteRequest.findMany({
      where: {
        createdAt: { gte: since },
        status: { in: OPEN_QUOTE_STATUSES },
        dealLink: { is: null },
      },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: MAX_PER_RUN,
    });
  } catch (err) {
    // Most likely the QuoteDealLink table is not migrated yet.
    console.warn('[pipeline-sync] cannot read enquiries', err);
    return NextResponse.json({ skipped: true, reason: 'link table missing?' });
  }

  const counts = { created: 0, matched: 0, existing: 0, failed: 0 };
  for (const q of pending) {
    try {
      const r = await ensureDealForQuote(database, q.id);
      if (r.outcome !== 'not_found') counts[r.outcome] += 1;
    } catch (err) {
      counts.failed += 1;
      // Ids only: never a name, email or phone in the logs.
      console.warn('[pipeline-sync] card failed', {
        quoteRequestId: q.id,
        err,
      });
    }
  }

  // The one-line read on changed cards. Never fatal to the sweep.
  const summaries = await summariseChangedCards().catch((err) => {
    console.warn('[pipeline-sync] card summaries failed', err);
    return { checked: 0, written: 0, error: true };
  });

  // Only after the enquiries were really read: the "table missing" skip
  // above leaves no heartbeat, so the watchdog flags a net that is not there.
  await recordCronHeartbeat('pipeline-sync', {
    note: `${pending.length} checked, ${counts.created} new cards, ${counts.failed} failed`,
  });

  return NextResponse.json({ checked: pending.length, ...counts, summaries });
}

export const GET = handle;
export const POST = handle;
