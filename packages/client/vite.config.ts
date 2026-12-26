import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';
import { GAME_NAME } from '../shared/src/brand';

const pkg = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const SERVER = process.env.FATE_SERVER ?? 'http://localhost:2567';

/** Websocket proxy to the game server. A down server is a normal state in dev: keep the log quiet. */
const wsProxy = {
  target: SERVER,
  ws: true,
  changeOrigin: true,
  configure: (proxy: { on(ev: 'error', fn: (err: Error) => void): void }) => {
    let last = 0;
    proxy.on('error', (err) => {
      const now = Date.now();
      if (now - last > 10_000) console.warn(`[fate] game server unreachable at ${SERVER} (${err.message})`);
      last = now;
    });
  },
};

export default defineConfig({
  plugins: [{
    name: 'game-name',
    transformIndexHtml: (html: string) => html.replaceAll('%GAME_NAME%', GAME_NAME).replaceAll('%GAME_NAME_UPPER%', GAME_NAME.toUpperCase()),
  }],
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: {
    alias: {
      '@fate/shared': pkg('shared/src/index.ts'),
      '@fate/name-engine': pkg('name-engine/src/index.ts'),
      '@fate/skill-forge': pkg('skill-forge/src/index.ts'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] },
    proxy: { '/ws': wsProxy },
  },
  preview: { port: 5173, proxy: { '/ws': wsProxy } },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 2500,
    assetsInlineLimit: 0,
  },
  optimizeDeps: { include: ['phaser'] },
});
