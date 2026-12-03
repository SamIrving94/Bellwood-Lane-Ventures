import { defineConfig } from 'vitest/config';

// Only the pure modules are unit-tested (booking links, webhook signature).
export default defineConfig({
  test: {
    include: ['__tests__/**/*.test.ts'],
    environment: 'node',
  },
});
