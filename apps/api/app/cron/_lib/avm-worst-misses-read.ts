/**
 * The model read over the AVM's worst misses (feature `avm_worst_misses`).
 *
 * Once a month, after the backtest has stored its reading, one model call
 * looks at the worst misses and points at combinations worth counting. It
 * is display-only: nothing it returns reaches a valuation, an offer or a
 * seller, and it cannot change the AVM. Founder rule (Sep 2026): a method
 * change is judged on the hold-out first.
 *
 * What the model sees is the `features` of each miss (labels and bands),
 * its error as a whole percentage, and how common each label is across the
 * matched cohort. No address, no postcode, no price, no name.
 *
 * What comes back is checked by code before it is stored (`verifyNotes`):
 * every figure beside a note is counted by us, and a note that cites a sale
 * that does not fit, or that does not hold up when counted, is dropped.
 * How many were proposed and why any were dropped is stored too, so this
 * read can itself be measured.
 */

import {
  CLAUDE_SONNET,
  callClaudeForObject,
  hasLlmProvider,
} from '@repo/ai/claude';
import { z } from 'zod';
import {
  type DropReason,
  MISS_FEATURES,
  type MissFeature,
  type MissFeatures,
  type VerifiedNote,
  type WorstMissesFacts,
  verifyNotes,
} from './avm-worst-misses';

export const AVM_WORST_MISSES_FEATURE = 'avm_worst_misses';

/** Do not start a model call with less than this left of the cron's time. */
export const MIN_MS_FOR_READ = 75_000;
const ATTEMPT_TIMEOUT_MS = 45_000;

export type WorstMissesRead =
  | {
      /**
       * `not_run`: the cron stored its facts and was stopped before the read.
       * `too_few`: under the headline sample, so there is nothing to read.
       * `no_provider`: no model key is set.
       * `out_of_time`: the Land Registry calls used the cron's time.
       * `failed`: the model call failed or returned nothing usable.
       */
      status: 'not_run' | 'too_few' | 'no_provider' | 'out_of_time' | 'failed';
    }
  | {
      status: 'done';
      notes: VerifiedNote[];
      /** How many patterns the model proposed, before checking. */
      proposed: number;
      /** Why each dropped one was dropped. */
      dropped: DropReason[];
    };

const READ_SCHEMA = z.object({
  notes: z
    .array(
      z.object({
        title: z.string(),
        reading: z.string(),
        test: z.string(),
        where: z
          .array(
            z.object({ feature: z.enum(MISS_FEATURES), value: z.string() })
          )
          .min(1)
          .max(3),
        refs: z.array(z.string()),
      })
    )
    .max(4),
});

const SYSTEM_PROMPT = `You review the worst misses of a UK house valuation model (an AVM) for its two founders.

Each month the AVM's past estimates are compared with what the same homes later sold for. You are given the worst misses as a table of labels, and how common each label is across ALL the matched sales.

Your job: point at up to 4 combinations of labels that are worth counting, because they look much more common among the worst misses than among all sales. A combination is 1 to 3 conditions, each one a column and a value exactly as written in the table.

Rules:
- Use only columns and values that appear in the table. Never invent one.
- In "refs", list the misses (M1, M2, ...) that fit ALL the conditions. Check each one against the table. A wrong ref gets your whole note thrown away.
- A combination needs at least 3 misses behind it. Prefer combinations of 2 conditions that say more than either condition alone. Do not repeat a single-column pattern already listed under "Already counted".
- Do NOT write any number in "title" or "reading": no counts, no percentages, no prices. The counting is done by code afterwards and shown beside your words.
- "title": at most 8 words, plain English, what the pattern is.
- "reading": at most 40 words. Why this combination might make the AVM miss. Say "might". It is a guess to test, not a finding.
- "test": at most 30 words. One concrete thing to try on a hold-out set of past sales before changing anything.
- Short plain sentences. UK spelling. No jargon the founders would have to look up.
- If nothing stands out, return an empty list. An empty list is a good answer.`;

const COLUMNS: MissFeature[] = [...MISS_FEATURES];

const tally = (all: MissFeatures[], feature: MissFeature): string => {
  const counts = new Map<string, number>();
  for (const f of all) {
    counts.set(f[feature], (counts.get(f[feature]) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([value, n]) => `${value}=${n}`)
    .join(', ');
};

/** The user turn. Exported so what the model sees is tested without a call. */
export function buildWorstMissesPrompt(
  facts: Extract<WorstMissesFacts, { enough: true }>,
  allFeatures: MissFeatures[]
): string {
  const header = ['miss', 'error', ...COLUMNS].join(' | ');
  const rows = facts.misses.map((m) =>
    [
      m.ref,
      `${Math.round(m.absErr * 100)}%`,
      ...COLUMNS.map((c) => m.features[c]),
    ].join(' | ')
  );
  const already =
    facts.patterns.length > 0
      ? facts.patterns
          .map((p) => p.where.map((c) => `${c.feature}=${c.value}`).join(' & '))
          .join('; ')
      : '(none)';
  return [
    `Matched sales in total: ${facts.n}. Worst misses shown: ${facts.worstN}.`,
    '"direction" is over when the AVM said more than the home sold for.',
    '',
    'WORST MISSES',
    header,
    ...rows,
    '',
    'ALL MATCHED SALES: how many carry each value',
    ...COLUMNS.map((c) => `${c}: ${tally(allFeatures, c)}`),
    '',
    `Already counted (single columns): ${already}`,
  ].join('\n');
}

/**
 * Run the read. Never throws: a failure is a status, so the backtest's own
 * reading, card and heartbeat are never at the mercy of a model call.
 */
export async function readWorstMisses(args: {
  facts: WorstMissesFacts;
  allFeatures: MissFeatures[];
  /** Milliseconds the cron has left. */
  msLeft: number;
}): Promise<WorstMissesRead> {
  const { facts, allFeatures, msLeft } = args;
  if (!facts.enough) {
    return { status: 'too_few' };
  }
  if (!hasLlmProvider()) {
    return { status: 'no_provider' };
  }
  if (msLeft < MIN_MS_FOR_READ) {
    return { status: 'out_of_time' };
  }

  try {
    const result = await callClaudeForObject({
      system: SYSTEM_PROMPT,
      user: buildWorstMissesPrompt(facts, allFeatures),
      schema: READ_SCHEMA,
      maxTokens: 1200,
      temperature: 0,
      model: CLAUDE_SONNET,
      feature: AVM_WORST_MISSES_FEATURE,
      attemptTimeoutMs: ATTEMPT_TIMEOUT_MS,
      // Leave the cron room to store the answer.
      totalBudgetMs: Math.min(msLeft - 15_000, 2 * ATTEMPT_TIMEOUT_MS),
    });
    if (!result) {
      return { status: 'failed' };
    }
    const { notes, dropped } = verifyNotes(
      result.notes,
      facts.misses,
      allFeatures
    );
    return {
      status: 'done',
      notes,
      proposed: result.notes.length,
      dropped,
    };
  } catch (err) {
    console.warn('[avm-worst-misses] model read failed (non-fatal)', err);
    return { status: 'failed' };
  }
}
