import { defineConfig } from 'vitest/config';

// Only the pure module is unit-tested (what an alert says).
export default defineConfig({
  test: {
    include: ['__tests__/**/*.test.ts'],
    environment: 'node',
  },
});
