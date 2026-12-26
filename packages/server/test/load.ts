// Load test: `npx tsx packages/server/test/load.ts [bots=200] [seconds=20] [maps=6]`
// Runs the server in its own process, connects N wandering, fighting bots spread over
// a few maps, and reports server CPU, tick times and bandwidth per player.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import WebSocket from 'ws';
import type { C2S } from '@fate/shared';

process.env.FATE_AI = 'off'; // do not spend real AI quota on bots
const [BOTS, SECONDS, SPREAD] = [Number(process.argv[2]) || 200, Number(process.argv[3]) || 20, Number(process.argv[4]) || 6];
const MAPS = ['town_hearthmere', 'lowlands_mudfield', 'sunpetal_meadow', 'whisperbark_wood', 'lowlands_reedmarsh', 'mossheart_hollow', 'glasswind_dunes', 'frostveil_ridge'].slice(0, SPREAD);
const text = (d: WebSocket.RawData) => { const b = d as Buffer; return (b[0] === 0x78 ? inflateSync(b) : b).toString(); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

if (process.argv[2] === '--serve') {
  const { startFateServer } = await import('../src/core/server');
  const server = await startFateServer({ port: 0, persist: false, dev: true, staticDir: null, maxConnectionsPerIp: 5000, log: () => {} });
  let cpu = process.cpuUsage();
  process.on('message', (m) => {
    if (m === 'reset') { cpu = process.cpuUsage(); server.game.tickStats.maxMs = 0; return; }
    const d = process.cpuUsage(cpu);
    process.send!({ cpuMs: (d.user + d.system) / 1000, rssMb: process.memoryUsage().rss / 1e6, tick: server.game.tickStats, online: server.game.online.size });
  });
  process.send!({ port: server.port });
} else {
  const child = fork(fileURLToPath(import.meta.url), ['--serve'], { execArgv: process.execArgv });
  const next = <T>() => new Promise<T>((r) => child.once('message', (m) => r(m as T)));
  const { port } = await next<{ port: number }>();
  const letters = (i: number) => [i / 676, i / 26, i].map((n) => String.fromCharCode(97 + (Math.floor(n) % 26))).join('');
  let frames = 0, wire = 0;
  const bots = await Promise.all(Array.from({ length: BOTS }, async (_, i) => {
    await sleep(i * 15);
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const send = (m: C2S) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };
    await new Promise((r, j) => { ws.once('open', r); ws.once('error', j); });
    const entered = new Promise<void>((r) => {
      const on = (d: WebSocket.RawData) => { if (text(d).startsWith('{"t":"mapEnter"')) { ws.off('message', on); r(); } };
      ws.on('message', on);
    });
    send({ t: 'hello', client: 'load', packed: !process.argv.includes('--plain') });
    send({ t: 'createCharacter', name: `Loader${letters(i)}` });
    await entered;
    send({ t: 'chat', channel: 'map', text: '/level 12' });
    send({ t: 'chat', channel: 'map', text: `/tp ${MAPS[i % MAPS.length]}` });
    ws.on('message', () => { frames++; });
    return { ws, send, seq: 0, dir: i % 2 };
  }));
  await sleep(1500);
  child.send('reset');
  frames = 0;
  const wire0 = bots.reduce((a, b) => a + ((b.ws as unknown as { _socket: { bytesRead: number } })._socket.bytesRead), 0);
  const t0 = Date.now();
  for (let tick = 0; Date.now() - t0 < SECONDS * 1000; tick++) {
    for (const [i, b] of bots.entries()) {
      if ((tick + i) % 60 === 0) b.dir ^= 1;
      b.send({ t: 'input', input: { seq: ++b.seq, left: !!b.dir, right: !b.dir, up: false, down: false, jump: (tick + i) % 25 === 0, dtMs: 50 } });
      if ((tick + i) % 8 === 0) b.send({ t: 'basicAttack', facing: b.dir ? -1 : 1 });
    }
    await sleep(Math.max(0, t0 + (tick + 1) * 50 - Date.now()));
  }
  const secs = (Date.now() - t0) / 1000;
  wire = bots.reduce((a, b) => a + ((b.ws as unknown as { _socket: { bytesRead: number } })._socket.bytesRead), 0) - wire0;
  const answer = next<{ cpuMs: number; rssMb: number; tick: { avgMs: number; maxMs: number }; online: number }>();
  child.send('stats');
  const s = await answer;
  console.log(JSON.stringify({
    bots: BOTS, online: s.online, maps: MAPS.length, secs: +secs.toFixed(1),
    serverCpuPct: +((s.cpuMs / 10) / secs).toFixed(1), rssMb: Math.round(s.rssMb), tickAvgMs: +s.tick.avgMs.toFixed(2), tickMaxMs: +s.tick.maxMs.toFixed(1),
    msgsPerSecPerPlayer: +(frames / secs / BOTS).toFixed(1), wireKBsPerPlayer: +(wire / 1000 / secs / BOTS).toFixed(1),
  }));
  for (const b of bots) b.ws.terminate();
  child.kill();
  process.exit(0);
}
