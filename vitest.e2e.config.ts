import { defineConfig } from 'vitest/config'

// End-to-end tests drive a real browser against the real server with generous timeouts. Each
// test file starts its own host on free ports and its own browser, so up to four files run in
// parallel workers; the tests inside a file still run one after the other. E2E_WORKERS lowers the
// number of workers (scripts/e2e uses 2 locally so that the computer stays usable).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['e2e/**/*.e2e.ts'],
    globalSetup: ['e2e/support/globalSetup.ts'],
    fileParallelism: true,
    maxWorkers: Number(process.env.E2E_WORKERS ?? 4),
    testTimeout: 60_000,
    hookTimeout: 60_000,
    teardownTimeout: 30_000,
  },
})
