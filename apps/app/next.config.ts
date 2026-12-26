import path from 'node:path';
import { env } from '@/env';
import { config, withAnalyzer } from '@repo/next-config';
import { withLogging } from '@repo/observability/next-config';
import type { NextConfig } from 'next';

let nextConfig: NextConfig = withLogging(config);

// Batch spreadsheet uploads go through a Server Action (`batch/actions/upload.ts`),
// and Next caps Server Action request bodies at 1MB by default — the limit is
// enforced in the runtime BEFORE the action runs, so the action's own 10MB
// check never got a chance to fire and the founder just saw the generic error
// page. Raised to match the limit `uploadBatch` already validates against.
nextConfig.experimental = {
  ...nextConfig.experimental,
  serverActions: {
    ...nextConfig.experimental?.serverActions,
    bodySizeLimit: '10mb',
  },
  // A page you were on in the last half minute opens again at once, so going
  // back to a list never waits. It cannot hide a change: every action that
  // saves clears this, and Home, Inbox and a conversation look again by
  // themselves when you return to them (use-fresh-list.ts).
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
};
nextConfig.redirects = async () =>
  Object.entries(MOVED).map(([source, destination]) => ({
    source,
    destination,
    permanent: false,
  }));

// Two faults in Next 15.5, mended when the app is built. Taps that look dead,
// until Next is 16.3 or later: see react-missed-update.cjs. A page you have
// left coming back on screen: see next-late-answer.cjs.
const REACT_IN_THE_BROWSER =
  /[\\/]react-dom[\\/]cjs[\\/]react-dom-client\.production\.js$/;
const LATE_ANSWERS =
  /[\\/]router-reducer[\\/]reducers[\\/]server-patch-reducer\.js$/;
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
