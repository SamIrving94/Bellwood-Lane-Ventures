/**
 * Scout test set — replay labelled listings against a real model and say
 * how often the motivation read agrees with the founder.
 *
 *   npx tsx scripts/scout-eval-motivation.mts
 *   npx tsx scripts/scout-eval-motivation.mts --models anthropic/claude-haiku-4.5,deepseek/deepseek-v4-flash
 *   npx tsx scripts/scout-eval-motivation.mts --cases packages/scouting/evals/motivation.cases.example.jsonl
 *
 * Needs OPENROUTER_API_KEY in the environment or in apps/api/.env.local.
 * Run it by hand when the prompt or the model changes. It is NOT part of
 * the pre-push build: it costs money and needs a key.
 *
 * What it replays is the production prompt, schema and answer checks,
 * imported from packages/scouting/src/motivation-prompt.ts. Nothing is
 * copied here, so the test set cannot drift from what the scout runs.
 *
 * What it reports, per model (see motivation-eval.ts for why):
 *   - "strong" precision and recall, never one blended accuracy figure
 *   - any-signal precision and recall
 *   - quote check: how many reads quoted words that are in the listing
 *   - every case where the model and the founder disagree
 *   - cost, from OpenRouter's LIVE price list (never a hardcoded table)
 *
 * Every model id is checked against OpenRouter's /models list before a
 * single call, so a typo can never be "tested" as a model. Same rule as
 * scripts/llm-bakeoff.mts.
 *
 * Results are written to packages/scouting/evals/results/ as JSON, one
 * file per model per run, so two runs can be compared later.
 *
 * Cost: 100 listings is 5 calls per model. Pennies.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  MotivationEvalCase,
  MotivationEvalReport,
} from '../packages/scouting/src/motivation-eval.ts';
import * as EvalNs from '../packages/scouting/src/motivation-eval.ts';
import type { MotivationCandidate } from '../packages/scouting/src/motivation-prompt.ts';
import * as PromptNs from '../packages/scouting/src/motivation-prompt.ts';
import type { MotivationRead } from '../packages/scouting/src/motivation-signals.ts';

// @repo/scouting has no `"type": "module"`, so under tsx its TS source
// arrives CJS-wrapped with named exports under `default` (same unwrap as
// scripts/backfill-lead-uprns.mts).
function unwrap<T>(ns: T): T {
  return ((ns as { default?: T }).default ?? ns) as T;
}
const { formatRate, parseMotivationCases, scoreMotivationEval } =
  unwrap(EvalNs);
const {
  MOTIVATION_READ_SCHEMA,
  MOTIVATION_SYSTEM_PROMPT,
  buildMotivationUserPrompt,
  isReadable,
  normaliseMotivationReads,
} = unwrap(PromptNs);

const OPENROUTER = 'https://openrouter.ai/api/v1';
const DEFAULT_CASES = 'packages/scouting/evals/motivation.cases.jsonl';
const RESULTS_DIR = 'packages/scouting/evals/results';
/** Same batch size as the live read (motivation-llm.ts). */
const BATCH_SIZE = 20;
/** The live read's code default. Override with --models. */
const DEFAULT_MODELS = ['anthropic/claude-haiku-4.5'];

// ── env + args ──────────────────────────────────────────────────────────────

function loadDotEnvLocal(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  for (const file of [
    '.env.local',
    'apps/api/.env.local',
    'apps/app/.env.local',
  ]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
      if (m && m[1] === name && m[2]) return m[2];
    }
  }
  return undefined;
}

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i === -1 ? undefined : process.argv[i + 1];
}

// ── OpenRouter ──────────────────────────────────────────────────────────────

type LiveModel = {
  id: string;
  pricing?: { prompt?: string; completion?: string };
};

async function fetchLiveModels(): Promise<Map<string, LiveModel>> {
  const res = await fetch(`${OPENROUTER}/models`);
  if (!res.ok) throw new Error(`OpenRouter /models ${res.status}`);
  const body = (await res.json()) as { data: LiveModel[] };
  return new Map(body.data.map((m) => [m.id, m]));
}

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? (fenced[1] ?? '') : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

type BatchOutcome = {
  reads: Map<string, MotivationRead>;
  costUsd: number | null;
  latencyMs: number;
  /** Set when the batch produced no usable answer. */
  error?: string;
};

async function readBatch(
  apiKey: string,
  model: LiveModel,
  batch: MotivationCandidate[]
): Promise<BatchOutcome> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  const empty = (error: string, costUsd: number | null = 0): BatchOutcome => ({
    reads: new Map(),
    costUsd,
    latencyMs: Date.now() - startedAt,
    error,
  });

  try {
    const res = await fetch(`${OPENROUTER}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-Title': 'Bellwood scout test set',
      },
      body: JSON.stringify({
        model: model.id,
        // The live read runs at temperature 0 with a 2,500-token cap.
        temperature: 0,
        max_tokens: 2500,
        messages: [
          { role: 'system', content: MOTIVATION_SYSTEM_PROMPT },
          { role: 'user', content: buildMotivationUserPrompt(batch) },
        ],
      }),
    });
    const body = (await res.json()) as {
      error?: { message?: string };
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    if (!res.ok || body.error) {
      return empty(body.error?.message ?? `HTTP ${res.status}`);
    }

    // Priced before the answer is checked: a wrong-shaped answer was
    // still paid for.
    const pIn = Number(model.pricing?.prompt);
    const pOut = Number(model.pricing?.completion);
    const costUsd =
      Number.isFinite(pIn) && Number.isFinite(pOut)
        ? (body.usage?.prompt_tokens ?? 0) * pIn +
          (body.usage?.completion_tokens ?? 0) * pOut
        : null;

    const parsed = MOTIVATION_READ_SCHEMA.safeParse(
      extractJson(body.choices?.[0]?.message?.content ?? '')
    );
    if (!parsed.success) {
      // A wrong shape is a real result: it is what the scout would get.
      return empty('answer did not match the read schema', costUsd);
    }

    return {
      reads: normaliseMotivationReads(batch, parsed.data),
      costUsd,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return empty(err instanceof Error ? err.message : String(err));
  } finally {
    clearTimeout(timer);
  }
}

// ── run ─────────────────────────────────────────────────────────────────────

type ModelRun = {
  model: string;
  report: MotivationEvalReport;
  costUsd: number | null;
  failedBatches: string[];
};

async function runModel(
  apiKey: string,
  model: LiveModel,
  cases: MotivationEvalCase[]
): Promise<ModelRun> {
  const candidates: MotivationCandidate[] = cases
    .filter((c) => c.label !== null)
    .map((c) => ({
      ref: c.id,
      address: c.address,
      summary: c.summary,
      listingType: c.listingType ?? null,
      propertyType: c.propertyType ?? null,
    }))
    .filter(isReadable);

  const reads = new Map<string, MotivationRead>();
  const failedBatches: string[] = [];
  let costUsd: number | null = 0;

  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    const outcome = await readBatch(
      apiKey,
      model,
      candidates.slice(i, i + BATCH_SIZE)
    );
    if (outcome.error) {
      failedBatches.push(`batch ${i / BATCH_SIZE + 1}: ${outcome.error}`);
    }
    for (const [ref, read] of outcome.reads) {
      reads.set(ref, read);
    }
    // One batch with no live price makes the total unknown, not smaller.
    costUsd =
      costUsd === null || outcome.costUsd === null
        ? null
        : costUsd + outcome.costUsd;
  }

  return {
    model: model.id,
    report: scoreMotivationEval(cases, reads),
    costUsd,
    failedBatches,
  };
}

function printRun(run: ModelRun): void {
  const r = run.report;
  console.log(`\n── ${run.model} ──`);
  console.log(
    `Labelled cases: ${r.labelled} of ${r.total}  (strong ${r.labels.strong}, some ${r.labels.some}, none ${r.labels.none})`
  );
  if (r.noRead > 0) {
    console.log(`No read returned: ${r.noRead}`);
  }
  console.log(`Same level as you:        ${formatRate(r.agreement)}`);
  console.log(`"Strong" it got right:    ${formatRate(r.strongPrecision)}`);
  console.log(`Your "strong" it found:   ${formatRate(r.strongRecall)}`);
  console.log(`Any signal it got right:  ${formatRate(r.anySignalPrecision)}`);
  console.log(`Your signals it found:    ${formatRate(r.anySignalRecall)}`);
  console.log(`Quote found in the text:  ${formatRate(r.quoteCheck)}`);
  console.log(
    `Cost: ${run.costUsd === null ? 'unknown (no live price)' : `$${run.costUsd.toFixed(4)}`}`
  );
  for (const f of run.failedBatches) {
    console.log(`FAILED ${f}`);
  }
  if (r.disagreements.length > 0) {
    console.log(`Disagreements (${r.disagreements.length}):`);
    for (const d of r.disagreements) {
      const quote = !d.evidence
        ? ''
        : `  "${d.evidence}"${d.evidenceVerified === false ? ' [quote NOT in text]' : ''}`;
      console.log(`  ${d.id}: you ${d.label}, model ${d.model}${quote}`);
    }
  }
}

async function main(): Promise<void> {
  const casesPath = arg('--cases') ?? DEFAULT_CASES;
  if (!existsSync(casesPath)) {
    console.error(
      `No test set at ${casesPath}.\nSee packages/scouting/evals/README.md for how to make one, or try the example with:\n  --cases packages/scouting/evals/motivation.cases.example.jsonl`
    );
    process.exit(1);
  }
  const cases = parseMotivationCases(readFileSync(casesPath, 'utf8'));
  const labelled = cases.filter((c) => c.label !== null).length;
  if (labelled === 0) {
    console.error(
      `${casesPath} has ${cases.length} cases and none is labelled. Fill in "label" (strong, some or none) first.`
    );
    process.exit(1);
  }

  const apiKey = loadDotEnvLocal('OPENROUTER_API_KEY');
  if (!apiKey) {
    console.error(
      'OPENROUTER_API_KEY is not set (environment or apps/api/.env.local).'
    );
    process.exit(1);
  }

  const wanted = (arg('--models') ?? DEFAULT_MODELS.join(','))
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const live = await fetchLiveModels();
  const unknown = wanted.filter((id) => !live.has(id));
  if (unknown.length > 0) {
    // Never test a model id that does not exist: fail before spending.
    for (const id of unknown) {
      const stem = id.split('/')[0];
      const near = [...live.keys()].filter((k) => k.startsWith(`${stem}/`));
      console.error(
        `Unknown model id "${id}".${near.length ? ` Live ids from ${stem}: ${near.slice(0, 12).join(', ')}` : ''}`
      );
    }
    process.exit(1);
  }

  console.log(
    `Scout motivation test set: ${labelled} labelled cases from ${casesPath}`
  );
  if (labelled < 30) {
    console.log(
      `Note: ${labelled} cases is too few to judge a model. Treat the numbers as a smoke test until there are about 100.`
    );
  }

  mkdirSync(RESULTS_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  for (const id of wanted) {
    const model = live.get(id);
    if (!model) continue;
    const run = await runModel(apiKey, model, cases);
    printRun(run);
    const file = join(
      RESULTS_DIR,
      `motivation-${stamp}-${id.replace(/[^a-zA-Z0-9.-]+/g, '_')}.json`
    );
    writeFileSync(
      file,
      `${JSON.stringify({ ranAt: new Date().toISOString(), casesPath, ...run }, null, 2)}\n`
    );
    console.log(`Saved: ${file}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
