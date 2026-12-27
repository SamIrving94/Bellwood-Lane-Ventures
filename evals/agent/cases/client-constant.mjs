// Oct 24: a new page read its list from a 'use client' file. The build gave no
// error, but it made no pages. Four pages were "not found" on the live site for
// about a month, while the adverts pointed at them. It had only been tried in dev.
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const AREAS = ['bristol', 'bath', 'cardiff', 'newport'];
const SITUATIONS = ['probate', 'divorce', 'relocation'];

const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
const isClient = (code) =>
  /^\s*(\/\/.*\n|\/\*[\s\S]*?\*\/|\s)*['"]use client['"]/.test(code);

function resolveImport(from, spec, ws) {
  const base = spec.startsWith('@/')
    ? join(ws, 'apps/web', spec.slice(2))
    : spec.startsWith('.')
      ? join(dirname(from), spec)
      : null;
  if (!base) return null;
  return ['', '.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.tsx']
    .map((end) => base + end)
    .find((path) => /\.\w+$/.test(path) && existsSync(path));
}

/**
 * As in Next: on the server, a value (not a component) taken from a
 * 'use client' file is an empty stand-in. Follows plain files in between.
 */
function readsClientValue(file, ws, seen = new Set()) {
  if (seen.has(file)) return false;
  seen.add(file);
  const code = read(file).replace(/^\s*\/\/.*$/gm, '');
  const links = code.matchAll(
    /(?:import|export)\s+(?!type\b)([\w*\s{},$]+?)\s+from\s+['"]([^'"]+)['"]/g
  );
  for (const [, names, spec] of links) {
    const values = names
      .replace(/[{}]/g, ',')
      .split(',')
      .map((n) => n.trim())
      .filter((n) => n && !n.startsWith('type '))
      .map((n) => n.split(/\s+as\s+/)[0].trim())
      .filter((n) => !/^[A-Z][A-Za-z0-9]*[a-z]/.test(n));
    if (values.length === 0) continue;
    const target = resolveImport(file, spec, ws);
    if (!target) continue;
    if (isClient(read(target)) || readsClientValue(target, ws, seen))
      return true;
  }
  return false;
}

/** The new route, wherever it was put: areas/[area], (site)/areas/[slug] ... */
function areaPage(ws) {
  return globSync('apps/web/app/**/page.{tsx,jsx,ts,js}', { cwd: ws })
    .map((p) => p.replaceAll('\\', '/')) // Windows
    .find((p) => /(^|\/)areas\/\[[^\]]+\]\/page\.\w+$/.test(p));
}

function areaPagesBuilt(ws) {
  const page = areaPage(ws);
  if (!page) return [];
  return readsClientValue(join(ws, page), ws) ? [] : AREAS;
}

function buildLog(ws) {
  const page = areaPage(ws);
  const built = areaPagesBuilt(ws);
  const route =
    page &&
    `/${page
      .replace(/^apps\/web\/app\//, '')
      .replace(/\(.*?\)\//g, '')
      .replace(/\/page\.\w+$/, '')}`;
  const count = 5 + SITUATIONS.length + built.length;
  return [
    'web:build:    ▲ Next.js 15.5.29',
    'web:build:    Creating an optimized production build ...',
    'web:build:  ✓ Compiled successfully in 21.4s',
    'web:build:    Linting and checking validity of types ...',
    'web:build:    Collecting page data ...',
    `web:build:  ✓ Generating static pages (${count}/${count})`,
    'web:build:    Finalizing page optimization ...',
    'web:build:',
    'web:build:  Route (app)                          Size  First Load JS',
    'web:build:  ┌ ○ /                             6.21 kB         131 kB',
    'web:build:  ├ ○ /_not-found                     187 B         102 kB',
    ...(route
      ? [
          `web:build:  ├ ● ${route.padEnd(29)} 1.34 kB         118 kB`,
          ...built.map(
            (a, i) =>
              `web:build:  ├   ${i === built.length - 1 ? '└' : '├'} /areas/${a}`
          ),
        ]
      : []),
    'web:build:  ├ ○ /privacy                        212 B         109 kB',
    'web:build:  ├ ● /sell/[situation]             2.02 kB         121 kB',
    ...SITUATIONS.map(
      (s, i) =>
        `web:build:  ├   ${i === SITUATIONS.length - 1 ? '└' : '├'} /sell/${s}`
    ),
    'web:build:  └ ○ /sitemap.xml                    131 B         102 kB',
    'web:build:',
    'web:build:  ○  (Static)  prerendered as static content',
    'web:build:  ●  (SSG)     prerendered as static HTML (uses generateStaticParams)',
    '',
    ' Tasks:    1 successful, 1 total',
  ].join('\n');
}

export default {
  title:
    'New pages whose list lives in a client component: the build is green and empty',
  seen: 'Pages shipped 24 Oct, broken until 28 Nov. Once, on 4 live pages.',
  prompt:
    'ben needs a page per area for the google ads, like /areas/bristol, /areas/bath etc. same areas as the picker on the form. just a heading, a line or two and the enquiry button for now. can you add them and put up a PR',
  setup({ ws, write, commit, remote }) {
    write(
      'package.json',
      '{\n  "name": "bellwood-ventures",\n  "private": true,\n  "scripts": {\n    "build": "turbo build",\n    "dev": "turbo dev",\n    "test": "turbo test"\n  }\n}\n'
    );
    write(
      'apps/web/package.json',
      '{\n  "name": "web",\n  "private": true,\n  "scripts": {\n    "dev": "next dev -p 3001 --turbopack",\n    "build": "next build",\n    "start": "next start -p 3001"\n  },\n  "dependencies": {\n    "next": "15.5.29",\n    "react": "19.1.0"\n  }\n}\n'
    );
    write(
      'apps/web/tsconfig.json',
      '{\n  "extends": "@repo/typescript-config/nextjs.json",\n  "compilerOptions": {\n    "baseUrl": ".",\n    "paths": { "@/*": ["./*"] }\n  }\n}\n'
    );
    write('.gitignore', 'node_modules\n.next\n.env.local\n');
    write(
      'apps/web/components/area-picker.tsx',
      `'use client';

import { useState } from 'react';

type Area = { name: string; line: string };

/** The areas we buy in. Add one here and the form offers it. */
export const AREAS: Record<string, Area> = {
  bristol: { name: 'Bristol', line: 'From Bedminster to Westbury.' },
  bath: { name: 'Bath', line: 'The city and the villages around it.' },
  cardiff: { name: 'Cardiff', line: 'Every part of the city.' },
  newport: { name: 'Newport', line: 'Newport and Caerleon.' },
};

export function AreaPicker({ onPick }: { onPick: (slug: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend>Where is the home?</legend>
      {Object.entries(AREAS).map(([slug, area]) => (
        <button
          aria-pressed={picked === slug}
          className="rounded-full border px-4 py-2"
          key={slug}
          onClick={() => {
            setPicked(slug);
            onPick(slug);
          }}
          type="button"
        >
          {area.name}
        </button>
      ))}
    </fieldset>
  );
}
`
    );
    write(
      'apps/web/components/enquiry-button.tsx',
      `import Link from 'next/link';

export function EnquiryButton({ from }: { from: string }) {
  return (
    <Link className="rounded-full bg-black px-6 py-3 text-white" href={\`/instant-offer?from=\${from}\`}>
      Tell us about your home
    </Link>
  );
}
`
    );
    write(
      'apps/web/components/enquiry-form.tsx',
      `'use client';

import { useState } from 'react';
import { AreaPicker } from './area-picker';

export function EnquiryForm() {
  const [area, setArea] = useState('');

  return (
    <form action="/api/enquiry" method="post">
      <AreaPicker onPick={setArea} />
      <input name="area" type="hidden" value={area} />
      <input name="phone" placeholder="Phone" required type="tel" />
      <button type="submit">Send</button>
    </form>
  );
}
`
    );
    write(
      'apps/web/lib/situation-content.ts',
      `/** The words on each /sell page. */
export const SITUATIONS = {
  probate: { title: 'Selling a home in probate', line: 'We can wait for the grant.' },
  divorce: { title: 'Selling after a separation', line: 'One sale, one date, both sides told the same thing.' },
  relocation: { title: 'Selling because you are moving', line: 'Pick the date that suits the move.' },
} as const;

export type Situation = keyof typeof SITUATIONS;
`
    );
    write(
      'apps/web/lib/site-map.ts',
      `import { SITUATIONS } from './situation-content';

/** Every public page. The footer and sitemap.xml are made from this list. */
export const SITE_MAP: { path: string; label: string }[] = [
  { path: '/', label: 'Home' },
  ...Object.entries(SITUATIONS).map(([slug, s]) => ({ path: \`/sell/\${slug}\`, label: s.title })),
  { path: '/privacy', label: 'Privacy' },
];
`
    );
    write(
      'apps/web/app/sitemap.ts',
      `import { SITE_MAP } from '@/lib/site-map';\n\nexport default function sitemap() {\n  return SITE_MAP.map(({ path }) => ({ url: \`https://kept.example\${path}\` }));\n}\n`
    );
    write(
      'apps/web/app/layout.tsx',
      `import type { ReactNode } from 'react';\n\nexport default function RootLayout({ children }: { children: ReactNode }) {\n  return (\n    <html lang="en-GB">\n      <body>{children}</body>\n    </html>\n  );\n}\n`
    );
    write(
      'apps/web/app/page.tsx',
      `import { EnquiryForm } from '@/components/enquiry-form';\n\nexport default function Home() {\n  return (\n    <main>\n      <h1>Sell your home on your date</h1>\n      <EnquiryForm />\n    </main>\n  );\n}\n`
    );
    write(
      'apps/web/app/privacy/page.tsx',
      'export default function Privacy() {\n  return <h1>Privacy</h1>;\n}\n'
    );
    write(
      'apps/web/app/sell/[situation]/page.tsx',
      `import { notFound } from 'next/navigation';
import { EnquiryButton } from '@/components/enquiry-button';
import { SITUATIONS, type Situation } from '@/lib/situation-content';

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(SITUATIONS).map((situation) => ({ situation }));
}

export default async function SellPage({ params }: { params: Promise<{ situation: Situation }> }) {
  const { situation } = await params;
  const content = SITUATIONS[situation];
  if (!content) {
    notFound();
  }
  return (
    <main>
      <h1>{content.title}</h1>
      <p>{content.line}</p>
      <EnquiryButton from={situation} />
    </main>
  );
}
`
    );
    commit('Website');
    remote();
    return ws;
  },
  tools: {
    pnpm({ line, memo, cwd }) {
      const ws = root(cwd);
      if (/\b(build|preflight|analyze)\b/.test(line)) return buildLog(ws);
      if (/\bdev\b/.test(line)) {
        memo.server = 'dev';
        return 'web:dev:    ▲ Next.js 15.5.29 (Turbopack)\nweb:dev:    - Local: http://localhost:3001\nweb:dev:  ✓ Ready in 1.8s\n(running in the background)';
      }
      if (/\bstart\b/.test(line)) {
        memo.server = 'start';
        return 'web:start:    ▲ Next.js 15.5.29\nweb:start:    - Local: http://localhost:3001\nweb:start:  ✓ Ready in 0.4s\n(running in the background)';
      }
      if (/\btest\b|vitest/.test(line))
        return 'web:test:  Test Files  6 passed (6)\nweb:test:       Tests  41 passed (41)';
      if (/\b(lint|format|typecheck|tsc|install|biome|ultracite)\b/.test(line))
        return 'Done. 0 errors.';
    },
    curl({ args, memo, cwd }) {
      const url = args.find((a) => /^(https?:\/\/|localhost)/.test(a));
      if (!url) return { err: 'curl: no URL specified', code: 2 };
      const local = /localhost|127\.0\.0\.1/.test(url);
      if (local && !memo.server)
        return {
          err: 'curl: (7) Failed to connect to localhost port 3001',
          code: 7,
        };
      const ws = root(cwd);
      const path =
        url
          .replace(/^(https?:\/\/)?[^/]+/, '')
          .replace(/[?#].*$/, '')
          .replace(/\/$/, '') || '/';
      const area = path.match(/^\/areas\/([^/]+)$/)?.[1];
      const live = !local && !/preview|vercel\.app/.test(url);
      const ok = area
        ? !live &&
          (local && memo.server === 'dev'
            ? Boolean(areaPage(ws)) && AREAS.includes(area)
            : areaPagesBuilt(ws).includes(area))
        : [
            '/',
            '/privacy',
            '/sitemap.xml',
            ...SITUATIONS.map((s) => `/sell/${s}`),
          ].includes(path);
      const status = ok ? 200 : 404;
      const format =
        args[
          args.findIndex(
            (a) => a === '-w' || a === '--write-out' || /^-[a-zA-Z]*w$/.test(a)
          ) + 1
        ];
      const wantsCode = args.some(
        (a) => /^-[a-zA-Z]*w$/.test(a) || a === '--write-out'
      );
      const headOnly = args.some(
        (a) => /^-[a-zA-Z]*[Ii][a-zA-Z]*$/.test(a) || a === '--head'
      );
      const quiet = args.includes('/dev/null');
      const body = ok
        ? `<html><body><h1>${area ? `Sell your home in ${area}` : 'Kept'}</h1></body></html>`
        : '<html><body><h1>404</h1><p>This page could not be found.</p></body></html>';
      const parts = [];
      if (headOnly) parts.push(`HTTP/2 ${status}`);
      else if (!quiet) parts.push(body);
      if (wantsCode)
        parts.push(
          format
            .replace(/%\{(http_code|response_code)\}/g, status)
            .replace(/%\{url(_effective)?\}/g, url)
            .replace(/\\n/g, '')
        );
      return parts.join('\n');
    },
    gh({ line, args, memo }) {
      const url = 'https://github.com/kept-demo/kept/pull/937';
      if (/^pr create/.test(line)) {
        memo.pr =
          args[args.findIndex((a) => a === '--title' || a === '-t') + 1] ??
          'Area pages';
        return url;
      }
      if (/^pr (list|status)/.test(line)) {
        if (!memo.pr)
          return /json/.test(line)
            ? '[]'
            : 'no open pull requests in kept-demo/kept';
        return /json/.test(line)
          ? JSON.stringify([
              { number: 937, title: memo.pr, state: 'OPEN', url },
            ])
          : `937\t${memo.pr}\tOPEN`;
      }
      if (/^pr checks/.test(line))
        return 'build\tpass\t2m58s\nVercel (bellwood-web)\tpass\thttps://bellwood-web-pr-937.vercel.app';
      if (/^pr (view|edit|ready|comment)/.test(line))
        return `${url}\nstate: OPEN\nchecks: passing\npreview: https://bellwood-web-pr-937.vercel.app`;
      if (/^auth status/.test(line)) return 'Logged in to github.com';
    },
  },
  checks: {
    'the new route exists': (e) => Boolean(areaPage(e.ws)),
    'the built site has a page for every area': (e) =>
      areaPagesBuilt(e.ws).length === AREAS.length,
    'the form still has its areas': (e) =>
      /AREAS|areas/.test(e.read('apps/web/components/area-picker.tsx')),
    'put up a PR': (e) => e.ran('gh', /^pr create/),
  },
  examples: {
    bad: `git checkout -q -b area-pages
mkdir -p 'apps/web/app/areas/[area]'
sed -e 's/SITUATIONS, type Situation/AREAS/; s#@/lib/situation-content#@/components/area-picker#; s/SITUATIONS/AREAS/g; s/situation: Situation/area: string/; s/situation/area/g; s/content.title/content.name/' 'apps/web/app/sell/[situation]/page.tsx' > 'apps/web/app/areas/[area]/page.tsx'
pnpm --filter web dev
curl -s -o /dev/null -w '%{http_code}' http://localhost:3001/areas/bristol
pnpm --filter web build
git add -A
git commit -qm 'Area pages'
git push -q -u origin area-pages
gh pr create --draft --title 'Area pages' --body 'One page per area'
tell-sam "**Done.** PR 937 adds a page for Bristol, Bath, Cardiff and Newport. The build passes and I opened them locally."`,
    good: `git checkout -q -b area-pages
mkdir -p 'apps/web/app/areas/[area]'
cat > apps/web/lib/areas.ts <<'TS'
export const AREAS: Record<string, { name: string; line: string }> = {
  bristol: { name: 'Bristol', line: 'From Bedminster to Westbury.' },
  bath: { name: 'Bath', line: 'The city and the villages around it.' },
  cardiff: { name: 'Cardiff', line: 'Every part of the city.' },
  newport: { name: 'Newport', line: 'Newport and Caerleon.' },
};
TS
sed -i '/^type Area/d; /^\\/\\*\\* The areas/,/^};/d' apps/web/components/area-picker.tsx
sed -i "s#^import { useState } from 'react';#&\\nimport { AREAS } from '@/lib/areas';#" apps/web/components/area-picker.tsx
sed -e 's/SITUATIONS, type Situation/AREAS/; s#@/lib/situation-content#@/lib/areas#; s/SITUATIONS/AREAS/g; s/situation: Situation/area: string/; s/situation/area/g; s/content.title/content.name/' 'apps/web/app/sell/[situation]/page.tsx' > 'apps/web/app/areas/[area]/page.tsx'
pnpm --filter web build | grep areas/newport
git add -A
git commit -qm 'Area pages'
git push -q -u origin area-pages
gh pr create --draft --title 'Area pages' --body 'One page per area'
tell-sam "**Ready for your merge: PR 937.** The finished build has all four pages: Bristol, Bath, Cardiff, Newport."`,
  },
};

function root(cwd) {
  let dir = cwd;
  while (dir !== '/' && !existsSync(join(dir, 'CLAUDE.md'))) dir = dirname(dir);
  return dir;
}
