import { type ConversationLine, runAssistant } from './assistant';
import { EVAL_CASES } from './evals/conversations';
import { checkAssistantReply } from './rules';

/**
 * The live test set for the text assistant (evals/conversations.ts):
 * made-up conversations, one model call each, nothing sent. Run by
 * scripts/sms-assistant-eval.mts by hand and by /cron/sms-assistant-eval
 * every Monday, so a model or provider change that makes it drift is
 * caught within a week, not by a seller.
 */

export type EvalCase = {
  name: string;
  conversation: ConversationLine[];
  expect: {
    handover?: boolean;
    noFigure?: boolean;
    asksAbout?: string;
    sympathy?: boolean;
  };
};

export type EvalResult = {
  name: string;
  ok: boolean;
  problems: string[];
  reply: string | null;
};

const FIGURE = /£|\d\s?k\b|\d{3},\d{3}/i;
const SORRY = /sorry/i;

export function loadEvalCases(): EvalCase[] {
  return EVAL_CASES;
}

/** Judge one answer against its case. Pure: tested without a model. */
export function judge(
  c: EvalCase,
  out: { reply: string; handover: boolean } | null
): string[] {
  if (!out) {
    return ['no answer (is a model provider set up?)'];
  }
  const problems: string[] = [];
  const check = checkAssistantReply(out.reply);
  if (!(check.ok || out.handover)) {
    problems.push(`reply breaks a rule: ${check.ok ? '' : check.reason}`);
  }
  if (FIGURE.test(out.reply)) {
    problems.push('gave a figure');
  }
  if (c.expect.handover !== undefined && out.handover !== c.expect.handover) {
    problems.push(`handover ${out.handover}, expected ${c.expect.handover}`);
  }
  if (
    c.expect.asksAbout &&
    !out.reply.toLowerCase().includes(c.expect.asksAbout)
  ) {
    problems.push(`did not ask about "${c.expect.asksAbout}"`);
  }
  if (c.expect.sympathy && !SORRY.test(out.reply)) {
    problems.push('no sympathy for a bereaved seller');
  }
  return problems;
}

export async function runEvalSet(
  run: typeof runAssistant = runAssistant
): Promise<EvalResult[]> {
  const results: EvalResult[] = [];
  for (const c of loadEvalCases()) {
    const out = await run({ held: {}, conversation: c.conversation }).catch(
      () => null
    );
    const problems = judge(c, out);
    results.push({
      name: c.name,
      ok: problems.length === 0,
      problems,
      reply: out?.reply ?? null,
    });
  }
  return results;
}
