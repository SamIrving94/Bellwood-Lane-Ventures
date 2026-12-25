import sharedConfig from '@repo/testing';
import { mergeConfig } from 'vitest/config';

export default mergeConfig(sharedConfig, {
  resolve: {
    alias: {
      // The shared config points `@` at packages/testing; the site imports
      // `@/lib/...`, so a test that loads a route needs the app root.
      '@': new URL('./', import.meta.url).pathname.replace(/\/$/, ''),
      // `server-only` throws at import time outside a React server build.
      'server-only': new URL(
        '../../packages/property-data/test-shims/server-only.ts',
        import.meta.url
      ).pathname,
    },
  },
});
