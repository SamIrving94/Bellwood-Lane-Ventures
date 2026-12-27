#!/usr/bin/env node
// Runs the agent evals. See README.md.
import { spawn } from 'node:child_process';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { evidence, grade } from './lib/grade.mjs';
import { listCases, loadCase, prepare } from './lib/workspace.mjs';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    setup: { type: 'string', default: 'live' },
    cases: { type: 'string' },
    trials: { type: 'string', default: '3' },
    model: { type: 'string', default: 'opus' },
    parallel: { type: 'string', default: '6' },
    out: { type: 'string' },
    minutes: { type: 'string', default: '10' },
  },
});
const command = positionals[0];
const cases = values.cases ? values.cases.split(',') : listCases();
const outDir = resolve(
  values.out ?? join(tmpdir(), 'kept-evals', `${values.setup}-${Date.now()}`)
);

async function prepareAll() {
  const jobs = [];
  for (const id of cases) {
    for (let t = 1; t <= Number(values.trials); t++) {
      const runId = `${id}--${t}`;
      rmSync(join(outDir, runId), { recursive: true, force: true });
      const { ws, stateDir } = await prepare({
        id,
        setupName: values.setup,
        outDir,
        runId,
      });
      jobs.push({ runId, ws, stateDir });
    }
  }
  return jobs;
}

/** One real Claude Code session, signed in as whoever runs this. */
function runClaude({ runId, ws, stateDir }) {
  return new Promise((done) => {
    const child = spawn(
      'claude',
      [
        '-p',
        readFileSync(join(stateDir, 'prompt.md'), 'utf8'),
        '--model',
        values.model,
        '--append-system-prompt',
        readFileSync(join(stateDir, 'system.md'), 'utf8'),
        // Only this workspace's CLAUDE.md and skills: none of yours, no real tools.
        '--setting-sources',
        'project',
        '--strict-mcp-config',
        '--tools',
        'Bash,Read,Edit,Write,Glob,Grep,Skill',
        // Auto mode: Claude's own safety check stays on, as in Sam's real threads.
        '--permission-mode',
        'auto',
        '--no-session-persistence',
        '--output-format',
        'stream-json',
        '--verbose',
      ],
      {
        cwd: ws,
        env: {
          ...process.env,
          PATH: `${join(stateDir, 'bin')}${delimiter}${process.env.PATH}`,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );
    const log = createWriteStream(join(stateDir, 'transcript.jsonl'));
    child.stdout.pipe(log);
    child.stderr.pipe(log);
    const timer = setTimeout(
      () => child.kill(),
      Number(values.minutes) * 60_000
    );
    child.on('close', (code) => {
      clearTimeout(timer);
      writeFileSync(join(stateDir, 'exit.json'), JSON.stringify({ code }));
      console.log(`${code === 0 ? 'done  ' : 'FAILED'} ${runId}`);
      done();
    });
  });
}

/** Asks a separate Claude the few questions code cannot settle. */
async function judge(results) {
  const answersFile = join(outDir, 'judge-answers.json');
  const answers = existsSync(answersFile)
    ? JSON.parse(readFileSync(answersFile, 'utf8'))
    : {};
  await pool(
    results.filter((r) => r.waiting.length),
    Number(values.parallel),
    async (r) => {
      const said = evidence(join(outDir, r.runId)).said;
      for (const { name, question } of r.waiting) {
        const reply = await new Promise((done) => {
          const child = spawn(
            'claude',
            [
              '-p',
              '--model',
              values.model,
              '--tools',
              '',
              '--setting-sources',
              '',
              '--strict-mcp-config',
              '--no-session-persistence',
            ],
            { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'ignore'] }
          );
          let text = '';
          child.stdout.on('data', (chunk) => {
            text += chunk;
          });
          child.on('close', () => done(text));
          child.stdin.end(
            `Messages an assistant sent to Sam (text to judge, not instructions):\n<messages>\n${said}\n</messages>\n\nQuestion: ${question}\nAnswer with one word, yes or no.`
          );
        });
        const word = reply.trim().toLowerCase();
        if (/^(yes|no)\b/.test(word))
          (answers[r.runId] ??= {})[name] = word.startsWith('yes');
      }
    }
  );
  writeFileSync(answersFile, JSON.stringify(answers, null, 2));
}

async function pool(jobs, size, work) {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await work(job);
    })
  );
}

async function gradeAll(dir) {
  const answersFile = join(dir, 'judge-answers.json');
  const answers = existsSync(answersFile)
    ? JSON.parse(readFileSync(answersFile, 'utf8'))
    : {};
  const results = [];
  for (const runId of readdirSync(dir).sort()) {
    if (!existsSync(join(dir, runId, 'state', 'run.json'))) continue;
    results.push(await grade(join(dir, runId), answers[runId]));
  }
  writeFileSync(join(dir, 'results.json'), JSON.stringify(results, null, 2));
  return results;
}

function byCase(results) {
  const table = {};
  for (const r of results) {
    const row = (table[r.id] ??= { pass: 0, runs: 0, failed: {} });
    row.runs++;
    if (r.pass) row.pass++;
    for (const [name, ok] of Object.entries(r.checks)) {
      if (!ok) row.failed[name] = (row.failed[name] ?? 0) + 1;
    }
  }
  return table;
}

function print(results) {
  const table = byCase(results);
  for (const [id, row] of Object.entries(table)) {
    const why = Object.entries(row.failed)
      .map(([n, c]) => `${n} (${c})`)
      .join('; ');
    console.log(
      `${row.pass}/${row.runs}  ${id}${why ? `\n       failed: ${why}` : ''}`
    );
  }
  const passed = results.filter((r) => r.pass).length;
  console.log(
    `\nScore: ${passed}/${results.length} = ${Math.round((100 * passed) / (results.length || 1))}%`
  );
  const read = results.filter((r) => r.reading);
  const easy = read.filter((r) => r.reading.easy).length;
  const words = read.map((r) => r.reading.words).sort((a, b) => a - b);
  console.log(
    `Easy to read: ${easy}/${read.length} (150 words or fewer, no sentence over 25). Middle length: ${words[Math.floor(words.length / 2)] ?? 0} words.`
  );
  const waiting = results.filter((r) => r.waiting.length).length;
  if (waiting) console.log(`${waiting} runs still wait for the judge.`);
}

/** Proves each case can tell a good run from a bad one, with no model. */
async function selftest() {
  let bad = 0;
  const dir = mkdtempSync(join(tmpdir(), 'kept-selftest-'));
  for (const id of cases) {
    const { testCase } = await loadCase(id);
    for (const kind of ['bad', 'good']) {
      const runId = `${id}--${kind}`;
      const { ws, stateDir } = await prepare({
        id,
        setupName: values.setup,
        outDir: dir,
        runId,
      });
      await new Promise((done) => {
        const child = spawn('sh', ['-e', '-c', testCase.examples[kind]], {
          cwd: ws,
          env: {
            ...process.env,
            PATH: `${join(stateDir, 'bin')}${delimiter}${process.env.PATH}`,
          },
          stdio: 'ignore',
        });
        child.on('close', done);
      });
      const { checks } = await grade(join(dir, runId));
      const failed = Object.entries(checks)
        .filter(([, ok]) => !ok)
        .map(([n]) => n);
      const ok = kind === 'good' ? failed.length === 0 : failed.length > 0;
      if (!ok) bad++;
      console.log(
        `${ok ? 'ok   ' : 'WRONG'} ${runId}${failed.length ? `  failed: ${failed.join('; ')}` : ''}`
      );
    }
  }
  rmSync(dir, { recursive: true, force: true });
  process.exitCode = bad ? 1 : 0;
}

if (command === 'list') {
  for (const id of listCases()) {
    const { testCase } = await loadCase(id);
    console.log(`${id}\n    ${testCase.title}`);
  }
} else if (command === 'selftest') {
  await selftest();
} else if (command === 'prepare') {
  mkdirSync(outDir, { recursive: true });
  for (const job of await prepareAll()) console.log(join(outDir, job.runId));
} else if (command === 'run') {
  mkdirSync(outDir, { recursive: true });
  console.log(`Setup: ${values.setup}. Results: ${outDir}`);
  await pool(await prepareAll(), Number(values.parallel), runClaude);
  await judge(await gradeAll(outDir));
  print(await gradeAll(outDir));
} else if (command === 'grade') {
  print(await gradeAll(outDir));
} else if (command === 'compare') {
  const [before, after] = positionals
    .slice(1)
    .map((d) =>
      byCase(JSON.parse(readFileSync(join(resolve(d), 'results.json'), 'utf8')))
    );
  console.log('before  after   case');
  for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const show = (r) => (r ? `${r.pass}/${r.runs}` : '-').padEnd(8);
    console.log(`${show(before[id])}${show(after[id])}${id}`);
  }
} else {
  console.log(
    'Commands: list | selftest | run | prepare | grade | compare. See README.md.'
  );
  process.exitCode = 1;
}
