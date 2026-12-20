import { defineConfig } from 'vitest/config';

// The pure modules are unit-tested (phone numbers, the assistant's rules,
// Twilio's signature), and the conversation flow on an in-memory database.
// Nothing here calls Twilio or a model.
export default defineConfig({
  test: {
    include: ['__tests__/**/*.test.ts'],
    environment: 'node',
  },
  resolve: {
    alias: {
      // 'server-only' throws outside Next.js's react-server condition.
      'server-only': new URL('./test-shims/server-only.ts', import.meta.url)
        .pathname,
    },
  },
});
