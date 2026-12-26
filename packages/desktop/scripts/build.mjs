// Compiles the desktop app with esbuild:
//   dist/main.cjs               Electron main process
//   dist/preload.cjs            renderer bridge (fullscreen)
//   dist/server/fate-server.mjs  the whole game server as ONE self-contained ESM file
// Usage: node scripts/build.mjs [--minify]
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rmSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgs = join(root, '..');
const minify = process.argv.includes('--minify');
/** Only the server bundle (the online server's Docker image has no Electron). */
const serverOnly = process.argv.includes('--server-only');

const alias = {
  '@fate/shared': join(pkgs, 'shared/src/index.ts'),
  '@fate/name-engine': join(pkgs, 'name-engine/src/index.ts'),
  '@fate/skill-forge': join(pkgs, 'skill-forge/src/index.ts'),
};

rmSync(join(root, 'dist'), { recursive: true, force: true });

const t0 = Date.now();
await Promise.all([
  !serverOnly && build({
    entryPoints: [join(root, 'src/main.ts')],
    outfile: join(root, 'dist/main.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron'],
    sourcemap: 'linked',
    minify,
    logLevel: 'warning',
  }),
  // Sandboxed preload: one CommonJS file, only `electron` may be required.
  !serverOnly && build({
    entryPoints: [join(root, 'src/preload.ts')],
    outfile: join(root, 'dist/preload.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron'],
    minify,
    logLevel: 'warning',
  }),
  build({
    entryPoints: [join(root, 'src/server-entry.ts')],
    outfile: join(root, 'dist/server/fate-server.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    alias,
    // ws probes these optional native addons inside try/catch; without them it uses pure JS.
    external: ['bufferutil', 'utf-8-validate'],
    // CommonJS dependencies (ws) call require() for Node built-ins; give the ESM bundle a real one.
    banner: { js: "import { createRequire as __fateCreateRequire } from 'node:module'; const require = __fateCreateRequire(import.meta.url);" },
    sourcemap: 'linked',
    minify,
    legalComments: 'linked',
    logLevel: 'warning',
  }),
]);
console.log(`[desktop] built main + server bundle in ${Date.now() - t0} ms`);
