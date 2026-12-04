/**
 * The motivation read's prompt, schema and answer checks: the pure half.
 *
 * Split out of motivation-llm.ts (Dec 2026) so the test-set script
 * (scripts/scout-eval-motivation.mts) can replay the EXACT production
 * prompt and the EXACT production checks against any model, without
 * importing the server-only model client. If the prompt changes here, the
 * live scout and the test set change together. That is the point.
 *
 * No I/O, no model client. See motivation-llm.ts for the why of the read.
 */

import { z } from 'zod';
import {
  MOTIVATION_LEAD_TYPES,
  MOTIVATION_SIGNALS,
  type MotivationRead,
} from './motivation-signals';
import { quoteAppearsIn } from './quote-check';

/** Below this the "description" is a title, not evidence. */
export const MIN_SUMMARY_CHARS = 40;
/** Per-listing text sent to the model. */
export const SUMMARY_CHARS = 600;

export type MotivationCandidate = {
  /** Caller's identifier — echoed back, validated. */
  ref: string;
  address: string;
  summary: string | null | undefined;
  listingType?: string | null;
  propertyType?: string | null;
};

export const MOTIVATION_READ_SCHEMA = z.object({
  reads: z.array(
    z.object({
      ref: z.string(),
      level: z.enum(['strong', 'some', 'none']),
      signals: z.array(z.enum(MOTIVATION_SIGNALS)),
      leadType: z.enum(MOTIVATION_LEAD_TYPES).nullable(),
      evidence: z.string(),
    })
  ),
});

export type RawMotivationReads = z.infer<typeof MOTIVATION_READ_SCHEMA>;

export const MOTIVATION_SYSTEM_PROMPT = [
  'You read UK estate-agent listing descriptions for a property investor',
  'who buys directly from motivated sellers.',
  '',
  'For each listing decide whether the TEXT shows the seller is motivated',
  'to sell quickly or below market. Return JSON:',
  '{ "reads": [{ "ref", "level", "signals", "leadType", "evidence" }] }',
  '',
  'level:',
  '- "strong": the text states a reason to sell fast or cheap outright',
  '  (executor / deceased estate, repossession, cash buyers only, quick',
  '  sale wanted, relocation, divorce, landlord selling up, vacant + no',
  '  chain).',
  '- "some": a softer signal only (no onward chain, needs modernisation,',
  '  tenant in situ, short lease, previously at auction).',
  '- "none": nothing in the text. Most listings are "none".',
  '',
  'signals: ONLY values from the allowed list, ONLY when the text contains',
  'that signal. An empty list means level "none".',
  '',
  'leadType: the seller reason the text states OUTRIGHT, from the allowed',
  'list, else null. Do not infer: "no chain" alone is NOT probate; "needs',
  'work" alone is NOT empty_property. Executor / deceased estate → probate.',
  '',
  'evidence: a short quote (under 120 characters) from the listing.',
  '',
  'Rules of judgement:',
  '- Absence of information is never a signal. Marketing filler ("must be',
  '  seen", "priced to sell") is not a signal.',
  '- Return one entry per ref, every ref exactly once, nothing else.',
].join('\n');

/** True when the listing has enough text to be worth reading. */
export function isReadable(candidate: MotivationCandidate): boolean {
  return (candidate.summary ?? '').trim().length >= MIN_SUMMARY_CHARS;
}

/**
 * The listing text exactly as the model sees it: whitespace collapsed and
 * cut to SUMMARY_CHARS. The quote check runs against THIS string, not the
 * full blurb, so a quote from text the model never saw cannot pass.
 */
export function listingTextForModel(
  summary: string | null | undefined
): string {
  return (summary ?? '').replace(/\s+/g, ' ').trim().slice(0, SUMMARY_CHARS);
}

/** The user message for one batch of listings. */
export function buildMotivationUserPrompt(
  batch: MotivationCandidate[]
): string {
  const block = batch
    .map((c) =>
      [
        `ref: ${c.ref}`,
        `address: ${c.address}`,
        c.propertyType ? `type: ${c.propertyType}` : null,
        c.listingType ? `list: ${c.listingType}` : null,
        `text: ${listingTextForModel(c.summary)}`,
      ]
        .filter(Boolean)
        .join('\n')
    )
    .join('\n---\n');

  return `Allowed signals: ${MOTIVATION_SIGNALS.join(', ')}\nAllowed leadType: ${MOTIVATION_LEAD_TYPES.join(', ')}\n\nListings:\n${block}`;
}

/**
 * Turn the model's raw answer into the reads the pipeline trusts.
 *
 *   - A ref the batch did not contain is dropped: the model cannot invent
 *     or re-label leads. The first read per ref wins.
 *   - No signals means level 'none', whatever the model's level field says.
 *   - A lead type needs a real level behind it.
 *   - `evidenceVerified` records whether the quote appears, word for word,
 *     in the text the model was given.
 *
 * `evidenceVerified` is MEASURED here, not acted on. An unverified quote
 * does not change the score yet (founder rule: measure first). The run log
 * and the test set report the pass rate; whether an unverified read should
 * lose its points is a decision for when that number is known.
 */
export function normaliseMotivationReads(
  batch: MotivationCandidate[],
  raw: RawMotivationReads
): Map<string, MotivationRead> {
  const out = new Map<string, MotivationRead>();
  const byRef = new Map(batch.map((c) => [c.ref, c]));

  for (const r of raw.reads) {
    const candidate = byRef.get(r.ref);
    if (!candidate || out.has(r.ref)) {
      continue;
    }
    const signals = Array.from(new Set(r.signals));
    const level = signals.length === 0 ? 'none' : r.level;
    const read: MotivationRead = {
      level,
      signals,
      leadType: level === 'none' ? null : r.leadType,
      evidence: r.evidence.slice(0, 160),
    };
    if (level !== 'none') {
      read.evidenceVerified = quoteAppearsIn(
        r.evidence,
        listingTextForModel(candidate.summary)
      );
    }
    out.set(r.ref, read);
  }
  return out;
}
