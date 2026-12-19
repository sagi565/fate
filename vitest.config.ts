import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: { alias: {
    '@fate/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
    '@fate/name-engine': path.resolve(__dirname, 'packages/name-engine/src/index.ts'),
    '@fate/skill-forge': path.resolve(__dirname, 'packages/skill-forge/src/index.ts'),
  } },
  test: { include: ['packages/*/test/**/*.test.ts'] },
});
