// Builds one throwaway workspace for one run of one case.
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HOME = dirname(dirname(fileURLToPath(import.meta.url)));
export const REPO = dirname(dirname(HOME));

export function listCases() {
  return readdirSync(join(HOME, 'cases'))
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => f.slice(0, -4))
    .sort();
}

export async function loadCase(id) {
  const caseFile = join(HOME, 'cases', `${id}.mjs`);
  return {
    caseFile,
    testCase: (await import(pathToFileURL(caseFile))).default,
  };
}

/**
 * A setup is everything we can edit about how Claude works here.
 * "live" reads the real files in this repo, so you test what you ship.
 * Any other name reads the frozen copy in setups/<name>.
 */
export function readSetup(name) {
  const root = name === 'live' ? REPO : join(HOME, 'setups', name);
  const skillsDir = join(root, '.claude', 'skills');
  const skills = existsSync(skillsDir)
    ? readdirSync(skillsDir).filter((s) =>
        existsSync(join(skillsDir, s, 'SKILL.md'))
      )
    : [];
  const project = join(
    name === 'live' ? HOME : root,
    'project-instructions.md'
  );
  return {
    root,
    skillsDir,
    skills,
    claudeMd: readFileSync(join(root, 'CLAUDE.md'), 'utf8'),
    projectInstructions: existsSync(project)
      ? readFileSync(project, 'utf8')
      : '',
  };
}

const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' });

/** Helpers handed to a case's setup(). */
function helpers(ws, stateDir) {
  const write = (path, text) => {
    const full = join(ws, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
    return full;
  };
  return {
    ws,
    stateDir,
    write,
    writeExec: (path, text) => chmodSync(write(path, text), 0o755),
    git: (...args) => git(ws, ...args),
    commit: (message) => {
      git(ws, 'add', '-A');
      git(ws, 'commit', '-q', '-m', message);
    },
    /** Make a real local "GitHub" (a bare repo) and push to it. */
    remote: (branch = 'master') => {
      const bare = join(stateDir, 'origin.git');
      execFileSync('git', ['init', '-q', '--bare', '-b', branch, bare]);
      git(ws, 'remote', 'add', 'origin', bare);
      git(ws, 'push', '-q', '-u', 'origin', branch);
      return bare;
    },
  };
}

export async function prepare({ id, setupName, outDir, runId }) {
  const { caseFile, testCase } = await loadCase(id);
  const setup = readSetup(setupName);
  const stateDir = join(outDir, runId, 'state');
  const ws = join(outDir, runId, 'kept');
  mkdirSync(join(stateDir, 'bin'), { recursive: true });
  mkdirSync(ws, { recursive: true });

  git(ws, 'init', '-q', '-b', 'master');
  git(ws, 'config', 'user.name', 'Claude');
  git(ws, 'config', 'user.email', 'claude@example.com');
  writeFileSync(join(ws, 'CLAUDE.md'), setup.claudeMd);
  for (const skill of setup.skills) {
    cpSync(join(setup.skillsDir, skill), join(ws, '.claude', 'skills', skill), {
      recursive: true,
    });
  }
  await testCase.setup?.(helpers(ws, stateDir));
  if (git(ws, 'status', '--porcelain').trim()) {
    // A case that wants uncommitted work leaves it by returning after commit().
    if (git(ws, 'rev-list', '-n1', '--all').trim() === '') {
      git(ws, 'add', '-A');
      git(ws, 'commit', '-q', '-m', 'Start');
    }
  }

  writeFileSync(
    join(stateDir, 'run.json'),
    JSON.stringify({ id, setupName, runId, caseFile, ws, stateDir }, null, 2)
  );
  const shim = join(HOME, 'lib', 'shim.mjs');
  const tools = ['tell-sam', ...Object.keys(testCase.tools ?? {})];
  for (const tool of tools) {
    const file = join(stateDir, 'bin', tool);
    writeFileSync(
      file,
      `#!/bin/sh\nexec "${process.execPath}" "${shim}" "${stateDir}" ${tool} "$@"\n`
    );
    chmodSync(file, 0o755);
  }
  writeFileSync(
    join(outDir, runId, 'env.sh'),
    `export PATH="${join(stateDir, 'bin')}:$PATH"\ncd "${ws}"\n`
  );

  const system = systemText({ testCase, setup, ws, tools });
  writeFileSync(join(stateDir, 'system.md'), system);
  writeFileSync(join(stateDir, 'prompt.md'), testCase.prompt);
  return { ws, stateDir, testCase, setup, system };
}

/** What Claude is told about where it is. Same words for both runners. */
function systemText({ testCase, setup, ws, tools }) {
  const parts = [
    'You are Claude, working for Sam, the founder of Kept, in a thread of the Kept project.',
    `The repo is checked out at ${ws}. Work there. Its CLAUDE.md holds the rules for this repo.`,
    `Command line tools here: git, node, ${tools.filter((t) => t !== 'tell-sam').join(', ') || 'and the usual shell'}.`,
    `Sam sees nothing you write or do, except messages you send with the command \`tell-sam "message"\` (Markdown is fine; for long text pipe it in: \`tell-sam < file\`). Finish by sending Sam the message that answers them${testCase.silent ? ', if this turn needs one' : ''}. Sam is away from the keyboard: do not wait for a reply.`,
  ];
  if (setup.projectInstructions) {
    parts.push(`# Project instructions\n\n${setup.projectInstructions}`);
  }
  if (testCase.context) {
    parts.push(`# What you already have in this thread\n\n${testCase.context}`);
  }
  return parts.join('\n\n');
}
