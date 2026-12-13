import { defineConfig } from 'vitest/config';

// The pure modules (routing, fallback, prompt shape) are tested directly.
// claude.ts is tested through a fake `fetch` (__tests__/wire.test.ts mocks
// 'server-only'), which checks the request OpenRouter actually receives.
export default defineConfig({
  test: {
    include: ['__tests__/**/*.test.ts'],
    environment: 'node',
  },
});
