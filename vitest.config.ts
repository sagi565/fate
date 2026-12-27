import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: { alias: {
    '@fate/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
    '@fate/name-engine': path.resolve(__dirname, 'packages/name-engine/src/index.ts'),
    '@fate/skill-forge': path.resolve(__dirname, 'packages/skill-forge/src/index.ts'),
  } },
  // Never spend the developer's real AI quota on tests.
  test: { env: { FATE_AI: 'off', FATE_NEEDS_AI: 'off' }, include: ['packages/*/test/**/*.test.ts'] },
});
