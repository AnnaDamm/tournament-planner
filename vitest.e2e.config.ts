import { defineConfig } from 'vitest/config'

// End-to-end tests drive a real browser against the real server, so they run one file at a time
// with generous timeouts: determinism matters more than speed.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['e2e/**/*.e2e.ts'],
    globalSetup: ['e2e/support/globalSetup.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
    teardownTimeout: 30_000,
  },
})
