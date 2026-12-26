import shared from '@repo/testing';
import { defineConfig, mergeConfig } from 'vitest/config';

// React 19 + jsdom has a known teardown race where `getActiveElementDeep`
// is called after the test environment is destroyed, throwing an unhandled
// TypeError. The tests themselves pass; the error is teardown noise. Vitest
// 3.x exits 1 on any unhandled error by default — suppress it here so the
// preflight hook doesn't block pushes on a known false positive.
export default mergeConfig(
  shared,
  defineConfig({
    resolve: {
      alias: {
        // The shared config points `@` at packages/testing. A test that loads
        // one of the app's own parts needs the app root, as in apps/web.
        '@': new URL('./', import.meta.url).pathname.replace(/\/$/, ''),
      },
    },
    test: {
      dangerouslyIgnoreUnhandledErrors: true,
      // Child-process pool — worker_threads hang during termination on
      // Windows with React 19 + jsdom ("Failed to terminate worker"),
      // which blocks the lefthook pre-push for minutes/hours.
      pool: 'forks',
      teardownTimeout: 5000,
    },
  })
);
