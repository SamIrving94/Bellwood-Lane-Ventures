import path from 'node:path';
import { env } from '@/env';
import { NO_SUCH_FILE } from '@/lib/no-such-file';
import { config, withAnalyzer } from '@repo/next-config';
import { withLogging } from '@repo/observability/next-config';
import type { NextConfig } from 'next';

let nextConfig: NextConfig = withLogging(config);

// Spreadsheets of homes go up through a Server Action (`batch/actions/upload.ts`),
// and Next turns away anything over 1 MB before the action runs. Vercel does
// the same at 4.5 MB whatever this says, so 4 MB of sheet is the most that can
// ever get here, and the forms say so.
nextConfig.experimental = {
  ...nextConfig.experimental,
  serverActions: {
    ...nextConfig.experimental?.serverActions,
    bodySizeLimit: '4.5mb',
  },
  // A page you were on in the last half minute opens again at once, so going
  // back to a list never waits. It cannot hide a change: every action that
  // saves clears this, and the pages two people share ask by themselves
  // whether anything has changed (shell/keep-fresh.tsx).
  staleTimes: { dynamic: 30 },
};

// Pages that have moved, sent on before anything is loaded for nothing. Old
// emails, bookmarks and the links stored in to-dos still use these. Phones
// that installed the app before 24 Dec 2026 open on /ask, and an iPhone keeps
// doing so until the app is added again.
const MOVED = {
  '/ask': '/',
  '/contacts': '/outreach?tab=people',
  '/outreach/holds': '/outreach',
  '/marketing/queue': '/marketing',
  '/marketing/calendar': '/marketing/done',
  '/marketing/performance': '/reports/marketing',
  '/admin/llm-usage': '/settings/ai',
  '/settings/evals': '/settings',
};
nextConfig.redirects = async () =>
  Object.entries(MOVED).map(([source, destination]) => ({
    source,
    destination,
    permanent: false,
  }));

// Last, so the addresses in the shared config keep working: /ingest/ has files.
const { rewrites } = nextConfig;
nextConfig.rewrites = async () => {
  const shared = (await rewrites?.()) ?? [];
  return Array.isArray(shared)
    ? [...shared, NO_SUCH_FILE]
    : { ...shared, afterFiles: [...(shared.afterFiles ?? []), NO_SUCH_FILE] };
};

// Four faults in Next 15.5, mended when the app is built. Until Next is 16.3 or
// later: taps that look dead (react-missed-update.cjs), and a save that is lost
// without a word (next-lost-save.cjs). A page you have left coming back on
// screen: see next-late-answer.cjs. The page you are reading going when the
// signal does: see next-lost-signal.cjs.
const REACT_IN_THE_BROWSER =
  /[\\/]react-dom[\\/]cjs[\\/]react-dom-client\.production\.js$/;
const LATE_ANSWERS =
  /[\\/]router-reducer[\\/]reducers[\\/]server-patch-reducer\.js$/;
const LOST_SAVE = /[\\/]client[\\/]components[\\/]app-router-instance\.js$/;
const LOST_SIGNAL =
  /[\\/]router-reducer[\\/](fetch-server-response|reducers[\\/]refresh-reducer)\.js$/;
const { webpack } = nextConfig;
nextConfig.webpack = (webpackConfig, context) => {
  const built = webpack ? webpack(webpackConfig, context) : webpackConfig;
  if (!context.isServer) {
    built.module.rules.push(
      {
        test: REACT_IN_THE_BROWSER,
        use: [path.join(context.dir, 'react-missed-update.cjs')],
      },
      {
        test: LATE_ANSWERS,
        use: [path.join(context.dir, 'next-late-answer.cjs')],
      },
      {
        test: LOST_SAVE,
        use: [path.join(context.dir, 'next-lost-save.cjs')],
      },
      {
        test: LOST_SIGNAL,
        use: [path.join(context.dir, 'next-lost-signal.cjs')],
      }
    );
  }
  return built;
};

// Aggressively exclude dev-only and unused deps to stay under Vercel's
// 262MB lambda limit.
nextConfig.outputFileTracingExcludes = {
  '*': [
    'node_modules/@next/swc-*/**',
    'node_modules/@swc/core-*/**',
    'node_modules/.pnpm/@sentry+*/**',
    'node_modules/.pnpm/@opentelemetry+*/**',
    'node_modules/.pnpm/basehub*/**',
    'node_modules/.pnpm/@playwright+*/**',
    'node_modules/.pnpm/typescript*/**',
    'node_modules/.pnpm/@logtail+*/**',
    'node_modules/.pnpm/@knocklabs+*/**',
    'node_modules/.pnpm/@liveblocks+*/**',
    'node_modules/.pnpm/posthog-*/**',
    'node_modules/.pnpm/algoliasearch*/**',
    'node_modules/.pnpm/storybook*/**',
    'node_modules/.pnpm/vitest*/**',
    'node_modules/.pnpm/@testing-library+*/**',
    '**/*.map',
    '**/*.md',
    '**/CHANGELOG*',
    '**/LICENSE*',
    '**/.cache/**',
    '**/__tests__/**',
    '**/*.test.*',
    '**/*.spec.*',
    // The Prisma client is generated with both native and rhel binary
    // targets (see packages/database/prisma/schema.prisma); the lambda only
    // ever needs the rhel engine.
    '**/query_engine-windows.dll.node',
  ],
};

// Sentry intentionally disabled — adds ~100MB of source maps.
// Re-enable on a paid Vercel plan with bigger function limits.

if (env.ANALYZE === 'true') {
  nextConfig = withAnalyzer(nextConfig);
}

export default nextConfig;
