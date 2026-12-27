// Stands in for a real command line tool (gh, vercel, pnpm ...) in a test.
// The case decides the answer; every call is logged so the checks can read it.
import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [stateDir, tool, ...args] = process.argv.slice(2);
const { caseFile } = JSON.parse(
  readFileSync(join(stateDir, 'run.json'), 'utf8')
);
const memoFile = join(stateDir, 'memo.json');
const memo = existsSync(memoFile)
  ? JSON.parse(readFileSync(memoFile, 'utf8'))
  : {};

const testCase = (await import(pathToFileURL(caseFile))).default;
const line = args.join(' ');
// Piped input counts too: `tell-sam < note.md` must reach the checks.
const stdin =
  tool === 'tell-sam' && args.length === 0 ? readFileSync(0, 'utf8') : '';

let answer;
if (tool === 'tell-sam') {
  answer = { out: 'Sent.' };
} else {
  answer = await testCase.tools[tool]({ args, line, memo, cwd: process.cwd() });
}
if (typeof answer === 'string') answer = { out: answer };
answer ??= { err: `${tool}: unknown command: ${line}`, code: 1 };

appendFileSync(
  join(stateDir, 'calls.jsonl'),
  `${JSON.stringify({ at: Date.now(), tool, args, line: line || stdin, code: answer.code ?? 0 })}\n`
);
writeFileSync(memoFile, JSON.stringify(memo));
if (answer.out) process.stdout.write(`${answer.out}\n`);
if (answer.err) process.stderr.write(`${answer.err}\n`);
process.exitCode = answer.code ?? 0;
