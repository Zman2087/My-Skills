import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Testcontainers start Postgres in the repository test; everything else is fast and in-memory.
    hookTimeout: 120_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json-summary'],
      // The gate covers the logic layers (service + http); the repository is covered by the
      // integration test, which is skipped when Docker is unavailable.
      include: ['src/http/**/*.ts', 'src/notes/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/testing/**'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
