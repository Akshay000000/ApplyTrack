import { defineConfig } from 'vitest/config';

// Jest was dropped: its vm sandbox breaks the MongoDB driver's handshake
// ("Missing required sub-document 'driver'"). Vitest runs tests in plain
// Node processes, so the driver behaves as it does in production.
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setupEnv.js'],
    testTimeout: 20000,
    fileParallelism: false,
  },
});
