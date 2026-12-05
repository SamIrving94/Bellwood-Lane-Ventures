import { defineConfig } from 'vitest/config';

// The migrate scripts, and the one-pipeline rules (pipeline.ts) with a fake
// client. No database behind either.
export default defineConfig({
  test: {
    include: ['scripts/__tests__/**/*.test.mjs', '__tests__/**/*.test.ts'],
    environment: 'node',
  },
});
