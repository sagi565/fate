#!/usr/bin/env node
// Listening copies: node scripts/audio-wav.mjs <outDir> [song keys, comma separated] [--url http://localhost:5196]
// Writes the first 30 s of each song, plus one montage of effects, voices and ambience with its running order.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, list, ...rest] = process.argv.slice(2);
const songs = (list ?? 'autumn,port,coast,coral,storm,haunted,manor,crystal,clockwork,astral').split(',');
const url = rest[0] === '--url' ? rest[1] : 'http://localhost:5196';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
const GAIN = 1.5; // +3.5 dB over the game's default volume
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: chrome });
try {
  const page = await browser.newPage();
  await page.route('**/@vite/client', (r) => r.abort());
  await page.goto(`${url}/audio-lab.html`);
  await page.waitForFunction(() => window.audioLab);
  const save = async (file, items) => {
    writeFileSync(join(dir, file), Buffer.from(await page.evaluate(({ items, gain }) => window.audioLab.montage(items, gain), { items, gain: GAIN }), 'base64'));
    console.log(join(dir, file));
  };
  await Promise.all(songs.map((s, i) => save(`${String(i + 1).padStart(2, '0')}-${s}.wav`, [['song', s, 30]])));

  const all = await page.evaluate(() => window.audioLab.ITEMS);
  const len = (id) => (/boss_down/.test(id) ? 5 : /loot_legendary|quest_done|levelup/.test(id) ? 3 : /^(step|land|climb|jump|chat$|pickup|hit|heartbeat)/.test(id) ? 0.7 : 1.7) + 0.4;
  const fresh = ['step_', 'land_', 'climb', 'potion_', 'elixir', 'scroll', 'equip_', 'unequip', 'buy', 'sell', 'quest_', 'loot_', 'heartbeat', 'chat', 'whisper', 'party_join', 'boss_down'];
  const reworked = ['whoosh', 'slash', 'sizzle', 'jump', 'hit', 'pickup', 'levelup'];
  const items = [
    ...all.sfx.filter((id) => fresh.some((f) => id.startsWith(f)) || reworked.includes(id)).map((id) => ['sfx', id, len(id)]),
    ...all.voice.filter((id) => !id.endsWith(':boss')).map((id) => ['voice', id, 1.6]),
    ...all.voice.filter((id) => id.endsWith('roar:boss')).map((id) => ['voice', id, 3]),
    ...all.amb.map((id) => ['amb', id, 8]),
  ];
  let t = 0;
  const lines = items.map(([kind, id, sec]) => { const at = `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`; t += sec; return `${at}  ${{ sfx: 'effect', voice: 'creature', amb: 'ambience' }[kind].padEnd(9)} ${id}`; });
  await save('sound-effects-montage.wav', items);
  writeFileSync(join(dir, 'sound-effects-montage.txt'), `Running order of sound-effects-montage.wav (min:sec). Creature = shape:action.\r\n\r\n${lines.join('\r\n')}\r\n`);
} finally { await browser.close(); }
