/**
 * Run the text assistant on its test set (packages/sms/evals). Read-only:
 * calls the model, sends no text, writes nothing. See the README there.
 *
 *   pnpm tsx scripts/sms-assistant-eval.mts
 */
import { runEvalSet } from '../packages/sms/evals';

const results = await runEvalSet();
for (const r of results) {
  console.log(
    `${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : `: ${r.problems.join('; ')}`}`
  );
  if (r.reply) {
    console.log(`    → ${r.reply}`);
  }
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
process.exit(failed ? 1 : 0);
