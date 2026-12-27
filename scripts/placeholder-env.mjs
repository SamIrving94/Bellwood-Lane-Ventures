// Writes the same made-up env files CI uses, so a fresh clone can build and the
// pre-push check can pass. It reads them from the CI workflow, so the two
// cannot drift. It never touches an env file that is already there.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const workflow = readFileSync(
  join(root, '.github/workflows/build.yml'),
  'utf8'
);
const linesFor = (file) =>
  [...workflow.matchAll(/echo "([^"\n]+)" >> (\S+)/g)]
    .filter(([, line, target]) => target === file && !line.includes('${{'))
    .map(([, line]) => line);

const appLines = linesFor('apps/app/.env.local');
const files = {
  'apps/app/.env.local': appLines,
  'apps/web/.env.local': appLines,
  'apps/api/.env.local': appLines,
  'packages/database/.env': linesFor('packages/database/.env'),
};

for (const [file, lines] of Object.entries(files)) {
  if (lines.length === 0) {
    throw new Error(`No values for ${file} in .github/workflows/build.yml`);
  }
  if (existsSync(join(root, file))) {
    console.log(`kept     ${file} (already there)`);
    continue;
  }
  writeFileSync(join(root, file), `${lines.join('\n')}\n`);
  console.log(`written  ${file} (made-up values, not for real use)`);
}
