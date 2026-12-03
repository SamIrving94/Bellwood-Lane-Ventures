/**
 * Scout test set — pull real listing blurbs out of the leads table so the
 * founder can label them.
 *
 *   npx tsx scripts/run-with-prod-env.mts scripts/scout-eval-export.mts
 *   … scripts/scout-eval-export.mts --limit 150
 *
 * READ-ONLY. It runs one SELECT on ScoutLead and writes one local file:
 *   packages/scouting/evals/motivation.cases.jsonl   (gitignored)
 *
 * Each line is one listing with `"label": null`. The founder fills in
 * strong / some / none (see packages/scouting/evals/README.md), then
 * scripts/scout-eval-motivation.mts replays them against a model.
 *
 * Safe to run again: cases already in the file are kept exactly as they
 * are, labels included. Only new listings are added underneath.
 *
 * What it picks: leads that carry a listing blurb long enough for the
 * scout to read (same cut-off as the live read), newest first, spread
 * evenly across the lists they came from so one list cannot fill the set.
 * A blurb that appears twice is taken once.
 *
 * KNOWN LIMIT, read before trusting the numbers. ScoutLead only holds
 * listings the scout decided to KEEP. Listings it read and threw away are
 * not stored anywhere. So this set leans towards listings with a signal,
 * and it cannot show a signal the scout missed on a listing it rejected.
 * It measures "when the model says strong, is it right" well. It measures
 * "what did the model miss" only among kept leads.
 *
 * The file is gitignored on purpose: it holds real addresses (same rule
 * as scratch/, see .gitignore).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { PrismaClient } from '../packages/database/generated/client/index.js';
import * as EvalNs from '../packages/scouting/src/motivation-eval.ts';
import * as PromptNs from '../packages/scouting/src/motivation-prompt.ts';

// @repo/scouting has no `"type": "module"`, so under tsx its TS source can
// arrive CJS-wrapped with named exports under `default` (same unwrap as
// scripts/backfill-lead-uprns.mts).
function unwrap<T>(ns: T): T {
  return ((ns as { default?: T }).default ?? ns) as T;
}
const { parseMotivationCases } = unwrap(EvalNs);
const { isReadable } = unwrap(PromptNs);

const OUT = 'packages/scouting/evals/motivation.cases.jsonl';
/** How far back to look. Blurbs older than this were read by older prompts. */
const LOOKBACK_ROWS = 3000;

function numberArg(flag: string, fallback: number): number {
  const i = process.argv.indexOf(flag);
  const n = i === -1 ? Number.NaN : Number(process.argv[i + 1]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

type Picked = {
  id: string;
  address: string;
  summary: string;
  listingType: string | null;
  propertyType: string | null;
  source: string;
};

const db = new PrismaClient();

async function main(): Promise<void> {
  const limit = numberArg('--limit', 100);

  const existing = existsSync(OUT)
    ? parseMotivationCases(readFileSync(OUT, 'utf8'))
    : [];
  const have = new Set(existing.map((c) => c.id));
  const seenText = new Set(existing.map((c) => c.summary.trim().toLowerCase()));

  const rows = await db.scoutLead.findMany({
    orderBy: { createdAt: 'desc' },
    take: LOOKBACK_ROWS,
    select: { id: true, address: true, source: true, rawPayload: true },
  });

  // Group by the list each lead came from, newest first within a group.
  const bySource = new Map<string, Picked[]>();
  for (const row of rows) {
    if (have.has(row.id)) continue;
    const pd = (row.rawPayload as { propertyData?: Record<string, unknown> })
      ?.propertyData;
    const summary = typeof pd?.summary === 'string' ? pd.summary.trim() : '';
    if (!isReadable({ ref: row.id, address: row.address, summary })) continue;
    const key = summary.toLowerCase();
    if (seenText.has(key)) continue;
    seenText.add(key);

    const picked: Picked = {
      id: row.id,
      address: row.address,
      summary,
      listingType: typeof pd?.listingType === 'string' ? pd.listingType : null,
      propertyType:
        typeof pd?.propertyType === 'string' ? pd.propertyType : null,
      source: row.source,
    };
    const group = bySource.get(row.source) ?? [];
    group.push(picked);
    bySource.set(row.source, group);
  }

  // Deal one from each list in turn until the limit is reached.
  const groups = [...bySource.values()];
  const chosen: Picked[] = [];
  for (let round = 0; chosen.length < limit; round++) {
    let dealt = false;
    for (const group of groups) {
      if (round < group.length && chosen.length < limit) {
        chosen.push(group[round]);
        dealt = true;
      }
    }
    if (!dealt) break;
  }

  console.log(
    `Looked at ${rows.length} leads. ${[...bySource.values()].reduce((n, g) => n + g.length, 0)} have a blurb the scout could read and are not in the file yet.`
  );
  for (const [source, group] of bySource) {
    const taken = chosen.filter((c) => c.source === source).length;
    console.log(`  ${source}: ${taken} taken of ${group.length}`);
  }

  if (chosen.length === 0) {
    console.log('Nothing new to add. The file is unchanged.');
    return;
  }

  const lines = chosen.map((c) =>
    JSON.stringify({
      id: c.id,
      address: c.address,
      listingType: c.listingType,
      propertyType: c.propertyType,
      summary: c.summary,
      label: null,
      note: '',
    })
  );
  mkdirSync(dirname(OUT), { recursive: true });
  const before = existsSync(OUT) ? readFileSync(OUT, 'utf8').trimEnd() : '';
  writeFileSync(OUT, `${before ? `${before}\n` : ''}${lines.join('\n')}\n`);

  console.log(
    `Added ${chosen.length} listings to ${OUT} (${existing.length} were already there and are untouched).`
  );
  console.log(
    'Next: open the file and set "label" on each line. Guide: packages/scouting/evals/README.md'
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
