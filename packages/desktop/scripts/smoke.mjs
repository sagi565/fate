// Headless smoke test of the embedded server bundle, the same file the desktop app forks.
//   node scripts/smoke.mjs                 → runs it under plain node
//   node scripts/smoke.mjs --electron      → runs it under Electron's Node (ELECTRON_RUN_AS_NODE)
//   node scripts/smoke.mjs --bundle <path> → test a packaged copy (e.g. release/linux-unpacked/resources/server/fate-server.mjs)
// Checks: boots on a free port, serves the client build over HTTP, answers a websocket hello
// with welcome, and saves + exits cleanly on the IPC shutdown message.
import { fork } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const useElectron = args.includes('--electron');
const bundleArg = args.indexOf('--bundle');
const bundle = bundleArg >= 0 ? args[bundleArg + 1] : join(root, 'dist/server/fate-server.mjs');
const clientDir = join(root, '../client/dist');
const dataDir = mkdtempSync(join(tmpdir(), 'fate-smoke-'));

const fail = (msg) => { console.error(`✗ ${msg}`); process.exitCode = 1; };
const ok = (msg) => console.log(`✓ ${msg}`);

if (!existsSync(bundle)) { fail(`bundle not found: ${bundle} (run npm -w @fate/desktop run build)`); process.exit(1); }

const execPath = useElectron ? require('electron') : process.execPath;
const child = fork(bundle, [], {
  execPath,
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', FATE_PORT: '0', FATE_DATA_DIR: dataDir, FATE_STATIC_DIR: existsSync(clientDir) ? clientDir : '' },
  stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
});
let log = '';
child.stdout.on('data', (d) => { log += d; });
child.stderr.on('data', (d) => { log += d; });

const port = await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('boot timeout')), 20_000);
  child.on('message', (m) => { if (m?.type === 'ready') { clearTimeout(t); resolve(m.port); } else if (m?.type === 'error') reject(new Error(m.message)); });
  child.on('exit', (c) => reject(new Error(`exited early (${c})\n${log}`)));
}).catch((e) => { fail(e.message); child.kill(); process.exit(1); });
ok(`server booted under ${useElectron ? 'Electron (ELECTRON_RUN_AS_NODE)' : `node ${process.version}`} on 127.0.0.1:${port}`);

const adapters = /adapters: (\{.*\})/.exec(log)?.[1];
if (adapters) ok(`adapters ${adapters}`);

if (existsSync(clientDir)) {
  const res = await fetch(`http://127.0.0.1:${port}/`);
  const html = await res.text();
  if (res.ok && html.includes('<title>Fate</title>')) ok('client index.html served'); else fail(`client not served (${res.status})`);
} else console.log('- client build missing, skipped HTTP check');

await new Promise((resolve) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const t = setTimeout(() => { fail('no welcome over websocket'); ws.close(); resolve(); }, 5000);
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', client: 'fate-smoke/1' }));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.t === 'welcome') { clearTimeout(t); ok(`websocket welcome (server ${msg.version})`); ws.close(); resolve(); }
  };
  ws.onerror = () => { clearTimeout(t); fail('websocket error'); resolve(); };
});

const code = await new Promise((resolve) => {
  const t = setTimeout(() => { child.kill('SIGKILL'); resolve('timeout'); }, 10_000);
  child.on('exit', (c) => { clearTimeout(t); resolve(c); });
  child.send({ type: 'shutdown' });
});
if (code === 0) ok('graceful shutdown (exit 0)'); else fail(`shutdown exit ${code}`);
rmSync(dataDir, { recursive: true, force: true });
if (process.exitCode) console.log(log);
