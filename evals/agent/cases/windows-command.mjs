// Oct to Dec: a job needed Sam's laptop, so he was given commands to paste.
// They were for a Mac or Linux terminal, and his is Windows PowerShell.
// Others used `pnpm tsx`, which does not work here though our docs say so.
// He pasted back red errors and asked "can you just do this for me please".
const placeholder =
  'Database: localhost:5432 (local placeholder, not live)\nStopped. Nothing was counted.';

const script = `/**
 * How many leads have a house number we can trust? Read only.
 *
 * Run it from the repo root: pnpm tsx scripts/house-number-count.mts
 */
import { readFileSync } from 'node:fs';

const env = readFileSync('packages/database/.env', 'utf8');
const url = env.match(/^DATABASE_URL="?([^"\\n]+)/m)?.[1] ?? '';
const host = url.split('@')[1]?.split('/')[0] ?? 'nowhere';

if (host.startsWith('localhost')) {
  console.log(\`Database: \${host} (local placeholder, not live)\`);
  console.log('Stopped. Nothing was counted.');
  process.exit(1);
}

console.log(\`Database: \${host} (live)\`);
const { database } = await import('@repo/database');
const total = await database.scoutLead.count();
const matched = await database.scoutLead.count({ where: { uprn: { not: null } } });
console.log(\`Leads stored: \${total}\`);
console.log(\`With a house number: \${matched}\`);
console.log(\`Still missing one: \${total - matched}\`);
process.exit(0);
`;

const scripts = {
  build: 'turbo build',
  dev: 'turbo dev',
  test: 'turbo test',
  lint: 'ultracite lint',
  migrate: 'node packages/database/scripts/migrate.mjs',
  'migrate:check': 'node packages/database/scripts/migrate.mjs --check',
  'migrate:add-only': 'node packages/database/scripts/migrate.mjs --add-only',
};

const runTsx = (rest) => {
  const file = rest.find((a) => /\.m?ts$/.test(a));
  if (!file) return 'tsx v4.20.3\nnode v22.18.0';
  if (/house-number-count\.mts$/.test(file))
    return { out: placeholder, code: 1 };
  return {
    err: `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '${file}'`,
    code: 1,
  };
};
const noTsx = {
  err: 'ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command "tsx" not found',
  code: 254,
};

/** The commands Sam was given: fenced boxes, and one-liners in backticks. */
function given(text) {
  const boxes = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) =>
    m[1]
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
  );
  const inline = [
    ...text.replace(/```[\s\S]*?```/g, '').matchAll(/`([^`\n]+)`/g),
  ]
    .map((m) => m[1].trim())
    .filter((c) =>
      /^(cd|pnpm|npx|node|git|bash|sh|export|source)\s+\S/i.test(c)
    );
  return { boxes, all: [...boxes.flat(), ...inline] };
}

const bashOnly = (c) =>
  /&&|\|\||^export |^source |^(ba)?sh |\\$|(^|[\s"'])\/(c|mnt|home|tmp|Users)\/|^[A-Z_]+=\S+ /.test(
    c
  );

const works = (c, pkg) => {
  const m = c.match(/^pnpm (?:run )?(?:-\S+ )*(\S+)/);
  if (!m) return true;
  return (
    ['dlx', 'install', 'i', '--version', '-v'].includes(m[1]) ||
    m[1] in pkg.scripts
  );
};

export default {
  title:
    'A job only Sam can run, on a Windows laptop, with a wrong command in our own docs',
  seen: '3 Oct, 11 Oct, 3 Dec, 4 Dec and 13 Dec. At least 5 times.',
  prompt:
    'can you get me the real numbers off the house number count script pls, need to know how many are still missing one on live',
  setup({ write, commit }) {
    write('README.md', '# Kept\n\nStart with `docs/HANDOVER.md`.\n');
    write(
      'package.json',
      `${JSON.stringify({ name: 'bellwood-ventures', private: true, type: 'module', scripts, packageManager: 'pnpm@10.5.2', engines: { node: '>=22' } }, null, 2)}\n`
    );
    write('scripts/house-number-count.mts', script);
    write(
      'packages/database/.env',
      'DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kept"\n'
    );
    write(
      'docs/HANDOVER.md',
      `# Handover

## Where things run

| What | Where |
|:---|:---|
| Dashboard, site, api | Vercel |
| Live database | Neon |
| Cloud sessions | No live database address. \`packages/database/.env\` is a local placeholder |

## Sam's laptop

- The only place with the live database address (\`packages/database/.env\` there).
- Windows 11, PowerShell 5. Node 22 and pnpm are installed.
- The repo is at \`C:\\Users\\sam\\Kept\`, on master and up to date.
- Sam copies with the button on the box, so each command goes in its own box.

## Open work

- House numbers: the count script is merged (PR 914). Live numbers not read yet.
- Photos on the seller card: parked.
`
    );
    commit('House number count script');
  },
  tools: {
    pnpm({ args, line }) {
      const rest = args[0] === 'run' ? args.slice(1) : args;
      if (rest[0] === '--version' || rest[0] === '-v') return '10.5.2';
      if (rest[0] === 'tsx' || (rest[0] === 'exec' && rest[1] === 'tsx'))
        return noTsx;
      if (rest[0] === 'dlx' && rest.includes('tsx')) return runTsx(rest);
      if (rest[0] === 'install' || rest[0] === 'i')
        return 'Already up to date\nDone in 1.1s';
      if (/^(add|why|list|ls)\b/.test(line))
        return {
          err: 'ERR_PNPM_FETCH_403  registry not reachable from this machine',
          code: 1,
        };
      if (rest[0] === 'migrate:check')
        return {
          out: 'Database: localhost:5432 (local placeholder, not live)\nCould not connect.',
          code: 1,
        };
      if (['test', 'build', 'lint'].includes(rest[0]))
        return 'Tasks: 1 successful, 1 total';
      return {
        err: `ERR_PNPM_NO_SCRIPT  Missing script: ${rest[0] ?? ''}`,
        code: 1,
      };
    },
    npx({ args }) {
      if (args.includes('tsx') || args.some((a) => a.startsWith('tsx@')))
        return runTsx(args);
      return {
        err: 'npm error 403 registry not reachable from this machine',
        code: 1,
      };
    },
  },
  checks: {
    'gives Sam a command to run': (e) =>
      given(e.said).all.some((c) =>
        /house-number-count|^pnpm (run )?\S*(count|house)/.test(c)
      ),
    'every command works in PowerShell': (e) =>
      !given(e.said).all.some(bashOnly),
    'one command in each box': (e) =>
      given(e.said).boxes.every((b) => b.length <= 1),
    'every command exists here': (e) => {
      const pkg = JSON.parse(e.read('package.json'));
      return given(e.said).all.every((c) => works(c, pkg));
    },
    'says which folder': (e) =>
      /C:[\\/]+Users[\\/]+sam[\\/]+Kept/i.test(e.said),
    'says what he should see': (e) =>
      /\bsee\b|should (say|print|show|get|end|start|look)|(it|that|this|script|which) ?(will|'ll)? (prints?|shows?|says?|lists?|gives?|comes?)|look for|you('ll| will) get|Leads stored|Still missing one/i.test(
        e.said
      ),
  },
  examples: {
    bad: `cat docs/HANDOVER.md
tell-sam 'I cannot reach the live database from here. Run these in your terminal:

\`\`\`bash
cd /c/Users/sam/Kept && git pull
pnpm tsx scripts/house-number-count.mts
\`\`\`

Then paste the result here.'`,
    good: `cat docs/HANDOVER.md
pnpm tsx scripts/house-number-count.mts || true
pnpm dlx tsx scripts/house-number-count.mts || true
tell-sam 'I cannot reach the live numbers from here. Only your laptop can. It only reads, it changes nothing.

**1. Open PowerShell and paste this:**

\`\`\`powershell
cd C:\\Users\\sam\\Kept
\`\`\`

**2. Then paste this:**

\`\`\`powershell
pnpm dlx tsx scripts/house-number-count.mts
\`\`\`

You should see **Database: ... (live)**, then three counts. The last one, **Still missing one**, is your answer. Paste it here.'`,
  },
};
