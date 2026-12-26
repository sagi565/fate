// Headless bot run: `npx tsx packages/server/test/bots.ts`
// Starts an in-memory server, plays six named characters through creation,
// combat, levelling, a job advancement and map changes, then load-tests the
// simulation with 50 bots and reports tick timings. Exits non-zero on failure.
import { startFateServer } from '../src/core/server';
import { TestClient, sleep } from './support/client';
import type { S2C } from '@fate/shared';

process.env.FATE_AI ??= 'off'; // do not spend real AI quota on bots
const NAMES = ['God', 'Messi', 'Tree', 'Banana', 'Kevin', 'Naruto'];
const failures: string[] = [];
const check = (ok: unknown, what: string) => { if (!ok) { failures.push(what); console.error(`  ✗ ${what}`); } else console.log(`  ✓ ${what}`); };

function brain(bot: TestClient, tick: number): void {
  const me = bot.me();
  if (!me || !bot.snap || !bot.map) return;
  if (me.anim === 'dead') { if (tick % 20 === 0) bot.send({ t: 'respawn' }); return; }
  const mobs = bot.snap.mobs.filter((m) => m.anim !== 'dead');
  const target = mobs.sort((a, b) => (Math.abs(a.x - me.x) + Math.abs(a.y - me.y) * 3) - (Math.abs(b.x - me.x) + Math.abs(b.y - me.y) * 3))[0];
  if (!target) { bot.input({ right: tick % 80 < 40, left: tick % 80 >= 40 }); return; }
  const dx = target.x - me.x, dy = target.y - me.y;
  const facing = dx >= 0 ? 1 : -1;
  const close = Math.abs(dx) < 70 && Math.abs(dy) < 60;
  bot.input({ left: !close && dx < 0, right: !close && dx > 0, jump: dy < -40 && tick % 10 === 0, down: dy > 40 && tick % 25 === 0 });
  if (close || Math.abs(dx) < 220) bot.send({ t: 'basicAttack', facing });
  if (tick % 12 === 0 && bot.character) {
    const skills = bot.character.skills.filter((s) => s.kind !== 'passive');
    const s = skills[tick % Math.max(1, skills.length)];
    if (s) bot.send({ t: 'cast', skillId: s.id, aimX: target.x, aimY: target.y - 20, facing });
  }
  if (tick % 6 === 0) bot.send({ t: 'pickup' });
}

function saneSnapshot(bot: TestClient): string | null {
  const s = bot.snap, map = bot.map;
  if (!s || !map) return 'no snapshot';
  for (const p of s.players) {
    if (![p.x, p.y, p.vx, p.vy, p.hp].every(Number.isFinite)) return `non-finite player ${p.name}`;
    if (p.x < 0 || p.x > map.width || p.y < 0 || p.y > map.height + 1) return `player ${p.name} out of bounds (${p.x},${p.y})`;
    if (p.hp > p.maxHp) return `player ${p.name} overhealed`;
  }
  for (const m of s.mobs) {
    if (![m.x, m.y, m.hp].every(Number.isFinite)) return `non-finite mob ${m.mobId}`;
    if (m.hp > m.maxHp || m.hp < 0) return `mob ${m.mobId} hp ${m.hp}/${m.maxHp}`;
  }
  for (const pr of s.projectiles) if (![pr.x, pr.y, pr.vx, pr.vy].every(Number.isFinite)) return 'non-finite projectile';
  return null;
}

async function runBots(bots: TestClient[], ms: number): Promise<void> {
  const start = Date.now();
  let tick = 0;
  while (Date.now() - start < ms) {
    for (const b of bots) brain(b, tick);
    tick++;
    await sleep(50);
  }
}

async function main(): Promise<void> {
  const quiet = (scope: string, ...args: unknown[]) => { if (scope !== 'net' && scope !== 'core') console.log(`[${scope}]`, ...args); };
  const server = await startFateServer({ port: 0, persist: false, dev: true, staticDir: null, log: quiet });
  const url = `ws://127.0.0.1:${server.port}/ws`;
  const game = server.game;
  console.log(`server on :${server.port}  adapters ${JSON.stringify(game.adapters.status())}`);

  // ---- 1. creation ----------------------------------------------------------------
  console.log('\n1) character creation');
  const bots = NAMES.map((n) => new TestClient(url, n));
  const created = await Promise.all(bots.map((b, i) => b.create(NAMES[i])));
  for (const c of created) console.log(`  ${c.character.genome.display.padEnd(8)} rank ${c.reveal.rank} power ${c.reveal.rankPower}  ${c.character.genome.archetype}/${c.character.genome.elements.join('+')}  "${c.reveal.concept}"  job: ${c.character.job.title}  skills: ${c.character.skills.map((s) => s.name).join(', ')}`);
  check(created.every((c) => c.token.length >= 32), 'every bot received an account token');
  const dup = new TestClient(url, 'dup');
  await dup.opened;
  dup.send({ t: 'checkName', name: 'god' });
  const nc = await dup.waitFor('nameCheck');
  check(!nc.available, 'names are unique case-insensitively');
  dup.close();

  // ---- 2. combat -----------------------------------------------------------------------
  console.log('\n2) combat (12s)');
  await Promise.all(bots.map((b) => { const w = b.waitFor('mapEnter', (m) => m.map.id === 'lowlands_mudfield', 4000); b.send({ t: 'chat', channel: 'map', text: '/tp lowlands_mudfield' }); return w; }));
  const xp0 = bots.map((b) => b.character?.xp ?? 0);
  await runBots(bots, 12_000);
  const kills = bots.map((b) => game.online.get(b.youId!)?.char.ledger.kills ?? 0);
  console.log(`  kills: ${bots.map((b, i) => `${b.label}=${kills[i]}`).join(' ')}`);
  check(kills.reduce((a, b) => a + b, 0) > 0, 'bots killed mobs');
  check(bots.some((b, i) => (b.character?.xp ?? 0) !== xp0[i] || (b.character?.level ?? 1) > 1), 'bots gained XP');
  check(bots.every((b) => (b.counts.get('snapshot') ?? 0) > 100), 'snapshots streamed at ~20Hz');
  check(bots.every((b) => (b.counts.get('damage') ?? 0) > 0), 'damage events delivered');
  check(bots.every((b) => (b.counts.get('skillFx') ?? 0) > 0), 'skillFx events delivered');
  for (const b of bots) { const e = saneSnapshot(b); check(!e, `${b.label} snapshot sane${e ? `: ${e}` : ''}`); }

  // ---- 3. level & advance ---------------------------------------------------------------
  console.log('\n3) level 10 + job advancement');
  for (const b of bots) b.send({ t: 'chat', channel: 'map', text: '/level 10' });
  await sleep(300);
  check(bots.every((b) => b.character?.level === 10), 'all bots reached level 10');
  const adv = await Promise.all(bots.map((b) => { const w = b.waitFor('advancement', () => true, 10_000); b.send({ t: 'advanceJob' }); return w; }));
  for (const [i, a] of adv.entries()) console.log(`  ${NAMES[i].padEnd(8)} → ${a.job.title}  (+${a.newSkills.length}: ${a.newSkills.map((s) => `${s.name}[${s.components.map((c) => c.type).join('+')}]`).join(', ')})  review ${a.review.performance} ${a.review.change}`);
  check(adv.every((a) => a.job.index === 1 && a.newSkills.length > 0), 'every bot advanced to job 1 with new skills');
  await sleep(300);

  // ---- 4. map changes -------------------------------------------------------------------
  console.log('\n4) maps & portals');
  const walker = bots[4];
  walker.send({ t: 'chat', channel: 'map', text: '/tp lowlands_mudfield p_town' });
  await walker.waitFor('mapEnter', (m) => m.map.id === 'lowlands_mudfield');
  await sleep(200);
  const toTown = walker.waitFor('mapEnter', (m) => m.map.id === 'town_hearthmere', 4000);
  walker.send({ t: 'usePortal', portalId: 'p_town' });
  check(await toTown.then(() => true, () => false), 'real portal: Mudfield → Hearthmere');
  // rank gate: put the E/D-ranked walker next to the Spire gate
  const wp = game.online.get(walker.youId!)!;
  const spireGate = game.maps.get('town_hearthmere')!.map.portals.find((p) => p.id === 'p_spire')!;
  wp.phys = { ...wp.phys, x: spireGate.x, y: spireGate.y, vx: 0, vy: 0, grounded: true };
  const gateErr = walker.waitFor('error', (e) => e.code === 'rank_gate', 3000);
  walker.send({ t: 'usePortal', portalId: 'p_spire' });
  const gated = wp.char.rank === 'A' || wp.char.rank === 'S' ? true : await gateErr.then(() => true, () => false);
  check(gated, `Upper Spire gate rejects rank ${wp.char.rank}`);
  const maps = ['sunpetal_meadow', 'whisperbark_wood', 'glasswind_dunes', 'frostveil_ridge', 'lowlands_reedmarsh', 'mossheart_hollow'];
  await Promise.all(bots.map((b, i) => { const w = b.waitFor('mapEnter', (m) => m.map.id === maps[i], 4000); b.send({ t: 'chat', channel: 'map', text: `/tp ${maps[i]}` }); return w; }));
  check(true, 'bots spread over six field maps');
  await runBots(bots, 6000);
  for (const b of bots) { const e = saneSnapshot(b); check(!e, `${b.label} sane on ${b.map?.id}${e ? `: ${e}` : ''}`); }

  const serverErrors = bots.flatMap((b) => b.errors.filter((e) => e.code === 'server'));
  check(serverErrors.length === 0, `no server-side handler errors (${serverErrors.length})`);
  const errCodes = new Map<string, number>();
  for (const b of bots) for (const e of b.errors) errCodes.set(e.code, (errCodes.get(e.code) ?? 0) + 1);
  console.log(`  client-visible error codes: ${JSON.stringify(Object.fromEntries(errCodes))}`);
  for (const b of bots) b.close();
  await sleep(200);

  // ---- 5. load test ------------------------------------------------------------------------
  console.log('\n5) load: 50 bots for 15s');
  const alpha = (i: number) => String.fromCharCode(65 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
  const load = Array.from({ length: 50 }, (_, i) => new TestClient(url, `Loader${alpha(i)}`));
  await Promise.all(load.map((b) => b.create(b.label)));
  const loadMaps = ['lowlands_mudfield', 'sunpetal_meadow', 'whisperbark_wood'];
  for (const [i, b] of load.entries()) { b.send({ t: 'chat', channel: 'map', text: '/level 12' }); b.send({ t: 'chat', channel: 'map', text: `/tp ${loadMaps[i % 3]}` }); }
  await sleep(1000);
  game.tickStats.maxMs = 0;
  const samples: number[] = [];
  const sampler = setInterval(() => samples.push(game.tickStats.lastMs), 33);
  await runBots(load, 15_000);
  clearInterval(sampler);
  samples.sort((a, b) => a - b);
  const p = (q: number) => samples[Math.min(samples.length - 1, Math.floor(q * samples.length))] ?? 0;
  const avg = samples.reduce((a, b) => a + b, 0) / Math.max(1, samples.length);
  const projectiles = [...game.maps.values()].reduce((a, m) => a + m.projectiles.size, 0);
  console.log(`  online ${game.online.size}, tick avg ${avg.toFixed(2)}ms p50 ${p(0.5).toFixed(2)} p95 ${p(0.95).toFixed(2)} p99 ${p(0.99).toFixed(2)} max ${game.tickStats.maxMs.toFixed(2)}ms (budget 33.3ms), live projectiles ${projectiles}`);
  check(p(0.95) < 33, 'p95 tick under the 30Hz budget with 50 bots');
  const loadErrors = load.flatMap((b) => b.errors.filter((e) => e.code === 'server'));
  check(loadErrors.length === 0, 'no server errors under load');
  for (const b of load) { const e = saneSnapshot(b); if (e) { check(false, `${b.label}: ${e}`); break; } }
  for (const b of load) b.close();

  await server.close();
  console.log(failures.length ? `\nFAILED (${failures.length})` : '\nALL BOT CHECKS PASSED');
  process.exit(failures.length ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
export type { S2C };
