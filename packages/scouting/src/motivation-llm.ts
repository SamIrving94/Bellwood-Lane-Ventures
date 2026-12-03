/**
 * Listing-text motivation read — is this seller actually motivated?
 *
 * ## Why
 *
 * Scoring is rule-based and the lead type for a listing comes from WHICH
 * PropertyData distress list it arrived on (lead-type.ts). That is real
 * but coarse: a "reduced" listing whose description says "executor sale,
 * no onward chain, cash buyers preferred" carries the strongest motivation
 * on the feed and, until now, scored exactly like a landlord trimming the
 * price. The evidence was in the text we had already paid for. Nobody
 * read it.
 *
 * ## What this does
 *
 * A batched Haiku call reads every listing description and returns, from a
 * CLOSED vocabulary (motivation-signals.ts):
 *   - level: strong / some / none
 *   - signals: the motivation phrases the text actually contains
 *   - leadType: the seller reason the text states outright, or null
 *   - evidence: a short quote
 *
 * The pipeline then (a) upgrades the lead type when the text states a
 * stronger reason than the list implied (never downgrades), and (b) hands
 * the signals to the scorer as a capped acquisition factor. Both are
 * visible verbatim on the lead page — Steps, not Thoughts.
 *
 * ## Rules
 *   - Conservative: absence of text is never evidence. Only listings with a
 *     real description are read; the model is told not to infer.
 *   - Refs are validated: the model cannot invent or re-label leads.
 *   - Graceful: no key / model failure / bad row → no read → the lead
 *     scores exactly as before. The read can only add signal.
 *   - Bounded: batches of 20, a per-run cap, a deadline hook between
 *     waves. ~600 listings ≈ 30 Haiku calls ≈ pennies.
 *   - Routable: feature 'listing_motivation_read' on Settings → AI models.
 */

import { CLAUDE_HAIKU, callClaudeForObject } from '@repo/ai/claude';
import {
  MOTIVATION_READ_SCHEMA,
  MOTIVATION_SYSTEM_PROMPT,
  type MotivationCandidate,
  buildMotivationUserPrompt,
  isReadable,
  normaliseMotivationReads,
} from './motivation-prompt';
import type { MotivationRead } from './motivation-signals';

export type { MotivationCandidate } from './motivation-prompt';

export const MOTIVATION_FEATURE = 'listing_motivation_read';

/** Listings per model call. */
const BATCH_SIZE = 20;
/** Batches in flight at once. */
const CONCURRENCY = 4;
/** Hard cap per pipeline run — spend guard, not a quality choice. */
export const MAX_MOTIVATION_READS_PER_RUN = 600;

/**
 * Read motivation from listing text in batches. Returns ref → read for
 * listings that had enough text to read (level may still be 'none').
 * Never throws; a failed batch simply yields no reads for its listings.
 */
export async function readListingMotivation(
  candidates: MotivationCandidate[],
  opts: { shouldStop?: () => boolean } = {}
): Promise<Map<string, MotivationRead>> {
  const reads = new Map<string, MotivationRead>();
  const readable = candidates
    .filter(isReadable)
    .slice(0, MAX_MOTIVATION_READS_PER_RUN);
  if (readable.length === 0) {
    return reads;
  }

  const batches: MotivationCandidate[][] = [];
  for (let i = 0; i < readable.length; i += BATCH_SIZE) {
    batches.push(readable.slice(i, i + BATCH_SIZE));
  }

  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    if (opts.shouldStop?.()) {
      break;
    }
    const wave = batches.slice(i, i + CONCURRENCY);
    const results = await Promise.all(wave.map((b) => readBatch(b)));
    for (const map of results) {
      for (const [ref, read] of map) {
        reads.set(ref, read);
      }
    }
  }
  return reads;
}

async function readBatch(
  batch: MotivationCandidate[]
): Promise<Map<string, MotivationRead>> {
  // Prompt, schema and answer checks live in motivation-prompt.ts so the
  // test-set script replays exactly what runs here.
  const result = await callClaudeForObject({
    system: MOTIVATION_SYSTEM_PROMPT,
    user: buildMotivationUserPrompt(batch),
    schema: MOTIVATION_READ_SCHEMA,
    maxTokens: 2500,
    temperature: 0,
    model: CLAUDE_HAIKU,
    feature: MOTIVATION_FEATURE,
    attemptTimeoutMs: 45_000,
  });
  if (!result) {
    return new Map();
  }
  return normaliseMotivationReads(batch, result);
}
