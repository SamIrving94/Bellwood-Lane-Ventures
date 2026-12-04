/**
 * Scoring the motivation read against a founder-labelled test set.
 *
 * The scout's motivation read can add points and upgrade a lead type, and
 * until Dec 2026 nothing measured whether it was right: the unit tests fake
 * the model and check batching, not answers. This is the measuring half.
 * The cases live in packages/scouting/evals/ (see the README there) and the
 * script scripts/scout-eval-motivation.mts replays them against a real
 * model. This file is the pure arithmetic in between, so it can be unit
 * tested without a model or a key.
 *
 * Why hits and misses are reported separately, never as one accuracy
 * figure: most listings are "none". A read that answered "none" to every
 * listing would score high on accuracy and find nothing. So for "strong"
 * the report gives:
 *   - precision: of the listings the model called strong, how many the
 *     founder agrees with (wrong ones cost a shortlist slot);
 *   - recall: of the listings the founder calls strong, how many the model
 *     found (missed ones are leads lost).
 *
 * Pure, no I/O.
 */

import type { MotivationLevel, MotivationRead } from './motivation-signals';

/** One labelled listing. `label` is the founder's call, not the model's. */
export type MotivationEvalCase = {
  id: string;
  address: string;
  summary: string;
  listingType?: string | null;
  propertyType?: string | null;
  /** The founder's label. Null means not labelled yet: skipped. */
  label: MotivationLevel | null;
  /** Optional note on why. For the founder, never sent to the model. */
  note?: string;
};

export type Rate = {
  /** Hits. */
  hit: number;
  /** Out of. */
  of: number;
  /** hit / of, or null when `of` is zero (nothing to measure). */
  rate: number | null;
};

export type MotivationDisagreement = {
  id: string;
  address: string;
  label: MotivationLevel;
  model: MotivationLevel | 'no_read';
  evidence: string | null;
  evidenceVerified: boolean | null;
};

export type MotivationEvalReport = {
  /** Cases in the file. */
  total: number;
  /** Cases with a founder label. Only these are scored. */
  labelled: number;
  /** Labelled cases the model returned no read for (too short, or failed). */
  noRead: number;
  /** Label counts, so a lopsided set is visible. */
  labels: Record<MotivationLevel, number>;
  /** Model and founder gave the same level. */
  agreement: Rate;
  /** "Strong": of those the model called strong, how many the founder did. */
  strongPrecision: Rate;
  /** "Strong": of those the founder called strong, how many the model did. */
  strongRecall: Rate;
  /** Any signal (strong or some) against any signal. Same two readings. */
  anySignalPrecision: Rate;
  anySignalRecall: Rate;
  /** Of reads with a signal, how many quoted words found in the text. */
  quoteCheck: Rate;
  /** Every labelled case where the model and the founder differ. */
  disagreements: MotivationDisagreement[];
};

function rate(hit: number, of: number): Rate {
  return { hit, of, rate: of === 0 ? null : hit / of };
}

const hasSignal = (level: MotivationLevel | 'no_read') =>
  level === 'strong' || level === 'some';

/**
 * Score model reads against labelled cases.
 *
 * A labelled case with no read counts as the model saying nothing was
 * there ("no_read"): for scoring it is a miss when the founder saw a
 * signal, and it is listed as a disagreement so it is never hidden.
 */
export function scoreMotivationEval(
  cases: MotivationEvalCase[],
  reads: Map<string, MotivationRead>
): MotivationEvalReport {
  const labels: Record<MotivationLevel, number> = {
    strong: 0,
    some: 0,
    none: 0,
  };
  const disagreements: MotivationDisagreement[] = [];

  let labelled = 0;
  let noRead = 0;
  let agree = 0;
  let modelStrong = 0;
  let labelStrong = 0;
  let bothStrong = 0;
  let modelAny = 0;
  let labelAny = 0;
  let bothAny = 0;
  let quoteChecked = 0;
  let quotePassed = 0;

  for (const c of cases) {
    if (!c.label) {
      continue;
    }
    labelled++;
    labels[c.label]++;

    const read = reads.get(c.id);
    const model: MotivationLevel | 'no_read' = read ? read.level : 'no_read';
    if (!read) {
      noRead++;
    }

    // "no_read" and "none" both mean the model found nothing.
    const sameLevel =
      model === c.label || (model === 'no_read' && c.label === 'none');
    if (sameLevel) {
      agree++;
    } else {
      disagreements.push({
        id: c.id,
        address: c.address,
        label: c.label,
        model,
        evidence: read?.evidence ?? null,
        evidenceVerified: read?.evidenceVerified ?? null,
      });
    }

    if (model === 'strong') {
      modelStrong++;
    }
    if (c.label === 'strong') {
      labelStrong++;
    }
    if (model === 'strong' && c.label === 'strong') {
      bothStrong++;
    }

    if (hasSignal(model)) {
      modelAny++;
    }
    if (hasSignal(c.label)) {
      labelAny++;
    }
    if (hasSignal(model) && hasSignal(c.label)) {
      bothAny++;
    }

    if (read && hasSignal(read.level)) {
      quoteChecked++;
      if (read.evidenceVerified) {
        quotePassed++;
      }
    }
  }

  return {
    total: cases.length,
    labelled,
    noRead,
    labels,
    agreement: rate(agree, labelled),
    strongPrecision: rate(bothStrong, modelStrong),
    strongRecall: rate(bothStrong, labelStrong),
    anySignalPrecision: rate(bothAny, modelAny),
    anySignalRecall: rate(bothAny, labelAny),
    quoteCheck: rate(quotePassed, quoteChecked),
    disagreements,
  };
}

/** "17 of 20 (85%)", or "none to measure" when there is nothing to divide. */
export function formatRate(r: Rate): string {
  if (r.rate === null) {
    return 'none to measure';
  }
  return `${r.hit} of ${r.of} (${Math.round(r.rate * 100)}%)`;
}

/**
 * Parse a JSONL test-set file: one JSON object per line, blank lines and
 * lines starting with `//` ignored. Throws with the line number on a bad
 * row: a silently skipped case would quietly shrink the test set.
 */
export function parseMotivationCases(text: string): MotivationEvalCase[] {
  const out: MotivationEvalCase[] = [];
  const seen = new Set<string>();
  const lines = text.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('//')) {
      continue;
    }
    let row: Record<string, unknown>;
    try {
      row = JSON.parse(line) as Record<string, unknown>;
    } catch {
      throw new Error(`line ${i + 1}: not valid JSON`);
    }
    const { id, address, summary, label } = row;
    if (typeof id !== 'string' || !id) {
      throw new Error(`line ${i + 1}: "id" must be a non-empty string`);
    }
    if (seen.has(id)) {
      throw new Error(`line ${i + 1}: duplicate id "${id}"`);
    }
    seen.add(id);
    if (typeof summary !== 'string' || !summary.trim()) {
      throw new Error(`line ${i + 1}: "summary" must be the listing text`);
    }
    if (
      !(label === null || label === undefined) &&
      label !== 'strong' &&
      label !== 'some' &&
      label !== 'none'
    ) {
      throw new Error(
        `line ${i + 1}: "label" must be "strong", "some", "none" or null`
      );
    }
    out.push({
      id,
      address: typeof address === 'string' ? address : '',
      summary,
      listingType: typeof row.listingType === 'string' ? row.listingType : null,
      propertyType:
        typeof row.propertyType === 'string' ? row.propertyType : null,
      label: (label ?? null) as MotivationLevel | null,
      note: typeof row.note === 'string' ? row.note : undefined,
    });
  }
  return out;
}
