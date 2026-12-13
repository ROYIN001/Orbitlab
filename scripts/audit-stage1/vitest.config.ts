import { defineConfig } from 'vitest/config';

// Optional evidence-generating diagnostics; deliberately outside the normal test suite.
export default defineConfig({
  test: {
    include: ['scripts/audit-stage1/*.test.ts'],
    environment: 'node',
    // S20-WL: the flight's data, registered as every flight's default (src/physics/flight-data.ts)
    setupFiles: ['src/physics/flight-data.ts'],
    maxWorkers: 1,
    testTimeout: 120_000,
  },
});
