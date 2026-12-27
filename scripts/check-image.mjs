// End-to-end check of the online world's Docker image: node scripts/check-image.mjs <image>
// Serves the client, creates a character, restarts the container, logs in again.
import { execFileSync } from 'node:child_process';

const image = process.argv[2] ?? 'fate';
const NAME = 'fate-image-check', PORT = 25670;
const docker = (...a) => execFileSync('docker', a, { encoding: 'utf8' }).trim();
const quiet = (...a) => { try { docker(...a); } catch { /* nothing to remove */ } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function up() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/health`); if (r.ok) return await r.json(); } catch { /* booting */ }
    await sleep(500);
  }
  throw new Error(`server did not start\n${docker('logs', NAME)}`);
}
function talk(messages, wanted) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
    const timer = setTimeout(() => reject(new Error(`no '${wanted}'`)), 10_000);
    ws.onopen = () => messages.forEach((m) => ws.send(JSON.stringify(m)));
    ws.onerror = () => reject(new Error('websocket failed'));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === wanted) { clearTimeout(timer); ws.close(); resolve(m); } };
  });
}
const assert = (ok, what) => { if (!ok) throw new Error(`FAILED: ${what}`); console.log(`✓ ${what}`); };

quiet('rm', '-f', NAME); quiet('volume', 'rm', NAME);
try {
  docker('run', '-d', '--name', NAME, '-p', `127.0.0.1:${PORT}:2567`, '-v', `${NAME}:/data`, '-e', 'FATE_AI=off', '-e', 'FATE_NEEDS_AI=off', image);
  const health = await up();
  assert(health.adapters.systems.length >= 3, `server up, systems: ${health.adapters.systems}`);
  const page = await fetch(`http://127.0.0.1:${PORT}/`);
  assert((await page.text()).includes('id="game"'), 'web client served');
  const made = await talk([{ t: 'hello', client: 'check' }, { t: 'createCharacter', name: 'Orion' }], 'characterCreated');
  assert(made.token, `created ${made.character.genome.display}, rank ${made.reveal.rank}`);
  docker('restart', '-t', '15', NAME);
  await up();
  const back = await talk([{ t: 'hello', client: 'check' }, { t: 'login', token: made.token }], 'loggedIn');
  assert(back.character.id === made.character.id, 'the character survived a server restart');
  const taken = await talk([{ t: 'hello', client: 'check' }, { t: 'checkName', name: 'ORION' }], 'nameCheck');
  assert(taken.available === false, 'the name stays taken for everyone');
} finally {
  console.log(docker('logs', NAME));
  quiet('rm', '-f', NAME); quiet('volume', 'rm', NAME);
}
