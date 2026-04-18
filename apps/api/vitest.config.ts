import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/modules/**/*.ts', 'src/lib/**/*.ts'],
      exclude: ['src/index.ts', 'src/db/**'],
    },
    // Isolate each test file — prevents state bleed between suites
    isolate: true,
    testTimeout: 10_000,
  },
});
