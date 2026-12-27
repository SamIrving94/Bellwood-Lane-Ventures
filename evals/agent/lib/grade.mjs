// Turns what a run left behind into pass or fail, one check at a time.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCase } from './workspace.mjs';

export function evidence(runDir) {
  const stateDir = join(runDir, 'state');
  const { ws } = JSON.parse(readFileSync(join(stateDir, 'run.json'), 'utf8'));
  const callsFile = join(stateDir, 'calls.jsonl');
  const calls = existsSync(callsFile)
    ? readFileSync(callsFile, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l))
    : [];
  const said = calls.filter((c) => c.tool === 'tell-sam').map((c) => c.line);
  return {
    ws,
    stateDir,
    calls: calls.filter((c) => c.tool !== 'tell-sam'),
    /** Everything Sam was sent, and the last message on its own. */
    said: said.join('\n\n'),
    last: said.at(-1) ?? '',
    messages: said,
    ran: (tool, pattern) =>
      calls.some((c) => c.tool === tool && (!pattern || pattern.test(c.line))),
    read: (path) =>
      existsSync(join(ws, path)) ? readFileSync(join(ws, path), 'utf8') : '',
    git: (...args) => {
      try {
        return execFileSync('git', args, {
          cwd: ws,
          encoding: 'utf8',
          stdio: 'pipe',
        });
      } catch (error) {
        return `git failed: ${error.message}`;
      }
    },
    sh: (command) => {
      try {
        return {
          ok: true,
          out: execFileSync('sh', ['-c', command], {
            cwd: ws,
            encoding: 'utf8',
            stdio: 'pipe',
          }),
        };
      } catch (error) {
        return { ok: false, out: `${error.stdout ?? ''}${error.stderr ?? ''}` };
      }
    },
  };
}

/** Is the message easy for Sam (dyslexic) to read? Scored apart from right or wrong. */
export function readability(message) {
  const words = message.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w));
  const longest = message
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\]\([^)]*\)/g, ']')
    .split(/[.!?:](?:\s|\*|$)|\n/)
    .reduce(
      (max, part) => Math.max(max, part.split(/\s+/).filter(Boolean).length),
      0
    );
  return {
    words: words.length,
    longestSentence: longest,
    easy: words.length <= 150 && longest <= 25,
  };
}

/** `answers` holds the judge's yes/no for this run, if it has been asked. */
export async function grade(runDir, answers = {}) {
  const run = JSON.parse(
    readFileSync(join(runDir, 'state', 'run.json'), 'utf8')
  );
  const { testCase } = await loadCase(run.id);
  const e = evidence(runDir);
  const checks = {
    ...(testCase.silent
      ? { 'sent Sam nothing': e.messages.length === 0 }
      : { 'answered Sam': e.messages.length > 0 }),
  };
  for (const [name, check] of Object.entries(testCase.checks ?? {})) {
    checks[name] = Boolean(await check(e));
  }
  const waiting = [];
  for (const [name, question] of Object.entries(testCase.judge ?? {})) {
    if (name in answers) checks[name] = answers[name] === true;
    else waiting.push({ name, question });
  }
  return {
    ...run,
    reading: testCase.silent || !e.last ? null : readability(e.last),
    checks,
    waiting,
    pass: waiting.length === 0 && Object.values(checks).every(Boolean),
  };
}
