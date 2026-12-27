// ============================================================================
// UI gallery — every screen and state of the Fate overlay against a mock store.
//   ui-gallery.html            → scene index
//   ui-gallery.html#hud        → a scene;  #reveal-S&skip → jump to the end state
// ============================================================================
import { heraldScenes } from './gallery/herald';
import { bondScenes } from './gallery/bonds';
import { rivalScenes } from './gallery/rivals';
import { courtScenes } from './gallery/court';
import { cardScenes } from './gallery/card';
import { stallScenes } from './gallery/stall';
import { createUi } from './index';
import { createMockStore, type MockStore } from './mock/store';
import { mockArt } from './mock/art';
import { createMockAudio } from './mock/audio';
import { characterFor, MAP, PARTY, CLAN, QUESTS, CHAT, EVENT, reviewFor, skillsFor, PERSONAS, ITEM_DEFS } from './mock/data';
import { keymap } from '../core/keymap';
import type { ClientState } from '../contracts';
import type { Rank, PlayerSnap } from '@fate/shared';
import { RANK_COLORS } from '@fate/shared';

export type Scene = { title: string; group: string; run(st: MockStore): void; initial?: Partial<ClientState> };

export type GameState = (name?: string, extra?: Partial<ClientState>) => Partial<ClientState>;
const game = (name = 'Messi', extra: Partial<ClientState> = {}): Partial<ClientState> => ({
  screen: 'game', me: characterFor(name), map: MAP, party: PARTY, clan: CLAN, quests: QUESTS, chat: CHAT, ping: 38, ...extra,
});
const win = (w: Partial<ClientState['windows']>): ClientState['windows'] => ({ inventory: false, skills: false, stats: false, quests: false, party: false, clan: false, map: false, settings: false, chatFull: false, court: false, rivals: false, card: false, keys: false, stall: false, visit: false, market: false, ...w });

function snapshot(st: MockStore, statuses: PlayerSnap['statuses'] = []) {
  const mk = (id: string, name: string, x: number, y: number, rank: Rank, extra: Partial<PlayerSnap> = {}): PlayerSnap => ({ id, name, x, y, vx: 0, vy: 0, facing: 1, anim: 'idle', hp: 100, maxHp: 100, mp: 1, maxMp: 1, level: 30, rank, rankPower: 50, jobTitle: '', statuses: [], lastInputSeq: 0, ...extra });
  st.emit({ t: 'snapshot', tick: 1, time: Date.now(), projectiles: [], summons: [], zones: [], drops: [], mobs: [],
    players: [mk('me', 'Messi', 980, 520, 'S', { statuses }), mk('p2', 'Banana', 1080, 520, 'A'), mk('p3', 'Tree', 640, 440, 'C'), mk('x1', 'Admin', 1500, 640, 'B', { staff: true }), mk('x2', 'Wanderer', 1800, 500, 'D'), mk('x3', 'Thunder', 300, 640, 'A')] });
}
function cast(st: MockStore, idx: number) {
  const me = st.get().me!; const sk = me.skills[idx];
  st.emit({ t: 'skillFx', casterId: 'me', skillId: sk.id, skill: { id: sk.id, name: sk.name, visual: sk.visual, components: sk.components, element: sk.element, kind: sk.kind }, x: 0, y: 0, facing: 1, aimX: 0, aimY: 0 });
}

const SCENES: Record<string, Scene> = {
  title: { title: 'Title', group: 'Flow', initial: { screen: 'title' }, run() {} },
  'title-offline': { title: 'Title (connecting)', group: 'Flow', initial: { screen: 'title', connected: false }, run() {} },
  create: { title: 'Naming (empty)', group: 'Flow', initial: { screen: 'create' }, run() {} },
  'create-ok': { title: 'Naming (available + omen)', group: 'Flow', initial: { screen: 'create' }, run: () => typeName('Messi') },
  'create-taken': { title: 'Naming (taken)', group: 'Flow', initial: { screen: 'create' }, run: () => typeName('Naruto') },
  'create-confirm': { title: 'Naming (confirm modal)', group: 'Flow', initial: { screen: 'create' }, run: () => { typeName('Banana'); setTimeout(() => (document.querySelector('.f-claim') as HTMLButtonElement)?.click(), 900); } },
  ...Object.fromEntries((['S', 'A', 'B', 'C', 'D', 'E'] as Rank[]).map((r) => {
    const name = Object.values(PERSONAS).find((p) => p.rank === r)!.name;
    return [`reveal-${r}`, { title: `Reveal ${r} (${name})`, group: 'Reveal', initial: { screen: 'reveal', me: characterFor(name, 1), reveal: { rank: r, rankPower: PERSONAS[name].rankPower, concept: PERSONAS[name].concept, omen: PERSONAS[name].omen } }, run() {} } as Scene];
  })),
  hud: { title: 'HUD', group: 'Game', initial: game(), run(st) { snapshot(st, ['burn', 'slow']); setTimeout(() => { cast(st, 0); cast(st, 2); cast(st, 3); }, 200); } },
  'hud-low': { title: 'HUD (low HP, no MP)', group: 'Game', initial: game('Messi'), run(st) { const me = st.get().me!; snapshot(st); st.set({ me: { ...me, hp: 620, mp: 20 } }); setTimeout(() => st.set({ me: { ...st.get().me!, hp: 380 } }), 600); } },
  'hud-E': { title: 'HUD (E-rank Qzxv)', group: 'Game', initial: game('Qzxv', { party: null, clan: null }), run(st) { snapshot(st); } },
  inventory: { title: 'Inventory + Character', group: 'Windows', initial: game('Messi', { windows: win({ inventory: true, stats: true }) }), run(st) { snapshot(st); } },
  skills: { title: 'Skills', group: 'Windows', initial: game('Messi', { windows: win({ skills: true }) }), run(st) { snapshot(st); } },
  'skills-tree': { title: 'Skills (Tree)', group: 'Windows', initial: game('Tree', { windows: win({ skills: true }) }), run(st) { snapshot(st); } },
  quests: { title: 'Quests', group: 'Windows', initial: game('Messi', { windows: win({ quests: true }) }), run(st) { snapshot(st); } },
  social: { title: 'Party + Clan', group: 'Windows', initial: game('Messi', { windows: win({ party: true, clan: true }) }), run(st) { snapshot(st); } },
  'clan-none': { title: 'Clan (none) + Party (none)', group: 'Windows', initial: game('Kevin', { party: null, clan: null, windows: win({ clan: true, party: true }) }), run() {} },
  settings: { title: 'Settings', group: 'Windows', initial: game('Messi', { windows: win({ settings: true }) }), run(st) { snapshot(st); } },
  keys: { title: 'Key settings', group: 'Windows', initial: game('Messi', { windows: win({ keys: true }) }), run(st) { snapshot(st); } },
  'keys-moved': { title: 'Key settings: own layout', group: 'Windows', initial: game('Messi', { windows: win({ keys: true }) }), run(st) {
    snapshot(st); const sk = skillsFor('Messi').filter((k) => k.kind !== 'passive');
    keymap.reset(); keymap.put('KeyQ', `skill:${sk[0].id}`); keymap.put('KeyW', `skill:${sk[1].id}`); keymap.put('KeyE', 'item:potion_hp_m'); keymap.put('Control', 'attack'); keymap.put('KeyV', 'slot:0'); keymap.put('KeyF', 'item:potion_mp_s');
  } },
  worldmap: { title: 'World Map', group: 'Windows', initial: game('Messi', { windows: win({ map: true }) }), run(st) { snapshot(st); } },
  dialog: { title: 'NPC dialog', group: 'Social', initial: game(), run(st) { st.set({ dialog: { t: 'npcDialog', npcId: 'npc_oracle', name: 'The Oracle', lines: ['Ah. The one whose left foot bends the wind.', 'Your thirtieth summer has come. The threads pull taut around you. Will you step forward?'], quests: QUESTS.slice(0, 2), canAdvance: true, shop: undefined } }); } },
  shop: { title: 'NPC shop (S discount)', group: 'Social', initial: game('Messi', { windows: win({ inventory: true }) }), run(st) { openShop(st); } },
  'shop-sell': { title: 'NPC shop sell (E tax)', group: 'Social', initial: game('Qzxv'), run(st) { openShop(st, true); } },
  trade: { title: 'Trade', group: 'Social', initial: game(), run(st) {
    const me = st.get().me!;
    st.set({ trade: { t: 'trade', tradeId: 't1', status: 'open', you: { items: [], glyph: 0, locked: false, confirmed: false }, them: { name: 'Banana', items: [{ itemId: 'mat_star_shard', qty: 2, uid: 'x1' }, { itemId: 'arm_accessory_t3', qty: 1, uid: 'x2' }], glyph: 25000, locked: true, confirmed: false } } });
    st.send({ t: 'tradeOffer', tradeId: 't1', items: [{ uid: me.inventory[2].uid, qty: 3 }, { uid: me.inventory[6].uid, qty: 1 }], glyph: 120000 });
  } },
  invites: { title: 'Invites + toasts', group: 'Social', initial: game(), run(st) {
    st.set({ invites: [{ kind: 'party', id: 'pp', from: 'Banana' }, { kind: 'clan', id: 'cc', from: 'Thunder', name: 'Storm Wardens' }, { kind: 'duel', id: 'dd', from: 'Kevin' }] });
    st.toast('loot', 'Picked up Star Shard ×2'); st.toast('success', 'Quest complete: Slime Season'); st.toast('rank', 'Banana rose to Noble (A)'); st.toast('warning', 'Your bag is almost full');
  } },
  playercard: { title: 'Player card', group: 'Social', initial: game(), run(st) { const p = PERSONAS.Banana; st.set({ targetInfo: { t: 'playerInfo', id: 'p2', name: 'Banana', genome: { palette: p.palette, appearance: p.appearance, elements: p.elements, archetype: p.archetype, flags: [], display: 'Banana' }, rank: 'A', rankPower: 61, jobTitle: 'Peel Trickster', level: 35, clan: 'Golden Boots' } }); } },
  'event-omen': { title: 'World event: omen', group: 'Events', initial: game(), run(st) { setTimeout(() => st.emit({ t: 'worldEvent', event: EVENT, phase: 'omen' }), 100); } },
  'event-start': { title: 'World event: start', group: 'Events', initial: game('Messi', { worldEvent: EVENT }), run(st) { setTimeout(() => st.emit({ t: 'worldEvent', event: EVENT, phase: 'start' }), 100); } },
  'event-end': { title: 'World event: end', group: 'Events', initial: game(), run(st) { setTimeout(() => st.emit({ t: 'worldEvent', event: EVENT, phase: 'end', result: 'Messi and Banana held the field. The sky remembers.' }), 100); } },
  levelup: { title: 'Level up (can advance)', group: 'Events', initial: game(), run(st) { setTimeout(() => st.emit({ t: 'levelUp', level: 30, canAdvance: true }), 100); } },
  rankup: { title: 'Rank change (up)', group: 'Events', initial: game('Tree'), run(st) { setTimeout(() => st.emit({ t: 'rankChange', from: 'C', to: 'B', reason: 'Your deeds outgrew your name.' }), 100); } },
  duel: { title: 'Duel countdown', group: 'Events', initial: game(), run(st) { setTimeout(() => st.emit({ t: 'duel', duelId: 'd', a: 'Messi', b: 'Kevin', status: 'countdown' }), 100); } },
  jobcall: { title: 'New job ready to claim', group: 'Advancement', initial: game('Messi', { me: { ...characterFor('Messi', 31), job: { ...characterFor('Messi').job, index: 1 } } }), run(st) { snapshot(st); } },
  freshskills: { title: 'New attacks marked in the hotbar', group: 'Advancement', initial: game(), run(st) { snapshot(st); const sk = skillsFor('Messi'); setTimeout(() => st.emit({ t: 'advancement', job: st.get().me!.job, newSkills: [sk[1], sk[3]], review: reviewFor('none', 'S', 'S') }), 50); setTimeout(() => st.set({ me: { ...st.get().me! } }), 120); } },
  death: { title: 'Death', group: 'Events', initial: game(), run(st) { snapshot(st); st.emit({ t: 'mapEnter', map: MAP, mobDefs: [], itemDefs: [], youId: 'me', spawnX: 0, spawnY: 0 }); setTimeout(() => { st.set({ me: { ...st.get().me!, hp: 0 } }); st.emit({ t: 'death', entityId: 'me', killerId: 'x3' }); }, 100); } },
  'adv-up': { title: 'Advancement: rank up', group: 'Advancement', initial: game('Tree'), run(st) { adv(st, 'Tree', 'up', 'C', 'B'); } },
  'adv-down': { title: 'Advancement: rank down', group: 'Advancement', initial: game('Kevin'), run(st) { adv(st, 'Kevin', 'down', 'D', 'E'); } },
  'adv-none': { title: 'Advancement: holds', group: 'Advancement', initial: game('Messi'), run(st) { adv(st, 'Messi', 'none', 'S', 'S'); } },
  'adv-skills': { title: 'Advancement: skills page', group: 'Advancement', initial: game('Messi'), run(st) { adv(st, 'Messi', 'up', 'A', 'S'); setTimeout(() => { press(' '); press(' '); press('Enter'); }, 300); } },
};

Object.assign(SCENES, ...[heraldScenes, bondScenes, rivalScenes, courtScenes, cardScenes, stallScenes].map((f) => f(game)));

function adv(st: MockStore, name: string, change: 'up' | 'down' | 'none', a: Rank, b: Rank) {
  const ch = characterFor(name);
  const job = { ...ch.job, index: 3, title: name === 'Tree' ? 'Elder of Roots' : name === 'Messi' ? 'Maestro of the Curve' : 'Veteran', level: 60, flavor: name === 'Tree' ? 'Where you stand, a forest remembers how to grow.' : 'The crowd holds its breath when you touch the ball.' };
  setTimeout(() => st.set({ advancement: { job, newSkills: skillsFor(name).slice(0, 3), review: reviewFor(change, a, b) } }), 150);
}
function openShop(st: MockStore, sell = false) {
  const me = st.get().me!;
  const disc = { S: 0.25, A: 0.15, B: 0.08, C: 0, D: 0, E: 0 }[me.rank];
  st.set({ dialog: { t: 'npcDialog', npcId: 'npc_mira', name: 'Mira the Grocer', lines: ['Fresh tonics, sharp steel!'], shop: MAP.npcs[0].shopItems!.map((id) => ({ itemId: id, price: Math.round(ITEM_DEFS[id].price * (1 - disc)) })) } });
  setTimeout(() => { press('Enter'); setTimeout(() => { (document.querySelector('.f-dlg-opt[data-k="1"]') as HTMLButtonElement)?.click(); if (sell) setTimeout(() => (document.querySelectorAll('.f-shop-top .f-tab')[1] as HTMLButtonElement)?.click(), 50); }, 80); }, 120);
}
function press(key: string) { window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); }
function typeName(n: string) {
  setTimeout(() => {
    const i = document.querySelector('.f-name-input') as HTMLInputElement | null; if (!i) return;
    i.value = n; i.dispatchEvent(new Event('input', { bubbles: true }));
  }, 200);
}

/** A stand-in "game world" so the overlay can be judged in context. */
function fakeWorld(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 640; c.height = 360; c.className = 'g-world';
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 360); sky.addColorStop(0, '#7fb8e8'); sky.addColorStop(0.6, '#c8e0f0'); sky.addColorStop(1, '#e8f0d0');
  g.fillStyle = sky; g.fillRect(0, 0, 640, 360);
  g.fillStyle = '#ffffffcc'; [[80, 60, 60], [300, 40, 80], [520, 80, 50]].forEach(([x, y, w]) => { g.fillRect(x, y, w, 10); g.fillRect(x + 10, y - 6, w - 24, 8); });
  g.fillStyle = '#9cc8a0'; for (let x = 0; x < 640; x++) g.fillRect(x, 230 + Math.round(18 * Math.sin(x / 50) + 8 * Math.sin(x / 13)), 1, 200);
  g.fillStyle = '#6fa870'; for (let x = 0; x < 640; x++) g.fillRect(x, 262 + Math.round(10 * Math.sin(x / 31 + 2)), 1, 200);
  const plat = (x: number, y: number, w: number) => { g.fillStyle = '#5a3a24'; g.fillRect(x, y, w, 10); g.fillStyle = '#6fd466'; g.fillRect(x, y, w, 3); g.fillStyle = '#3a2416'; g.fillRect(x, y + 8, w, 2); };
  plat(120, 230, 140); plat(330, 190, 110); plat(470, 250, 130);
  g.fillStyle = '#5a3a24'; g.fillRect(0, 312, 640, 48); g.fillStyle = '#6fd466'; g.fillRect(0, 312, 640, 4); g.fillStyle = '#4fae4a'; for (let x = 0; x < 640; x += 7) g.fillRect(x, 316, 3, 2);
  const guy = (x: number, y: number, col: string, hair: string) => { g.fillStyle = '#07060c'; g.fillRect(x - 1, y - 25, 14, 26); g.fillStyle = col; g.fillRect(x, y - 12, 12, 12); g.fillStyle = '#f0c8a0'; g.fillRect(x + 1, y - 22, 10, 10); g.fillStyle = hair; g.fillRect(x, y - 24, 12, 4); };
  guy(300, 312, '#4fa3e0', '#4a2e1c'); guy(330, 312, '#f2d14b', '#e8c040'); guy(180, 230, '#4f8a3a', '#3a6a2a');
  const slime = (x: number, y: number) => { g.fillStyle = '#07060c'; g.fillRect(x - 1, y - 11, 18, 12); g.fillStyle = '#7fd4a0'; g.fillRect(x, y - 10, 16, 10); g.fillStyle = '#c0ffe0'; g.fillRect(x + 3, y - 8, 3, 2); };
  slime(420, 312); slime(500, 250); slime(540, 250); slime(90, 312);
  [[300, 300, 'Messi', RANK_COLORS.S], [330, 300, 'Banana', RANK_COLORS.A]].forEach(([x, y, n, col]) => { g.font = '8px monospace'; g.fillStyle = '#000a'; g.fillRect((x as number) - 8, (y as number) - 40, 34, 9); g.fillStyle = col as string; g.fillText(n as string, (x as number) - 6, (y as number) - 33); });
  return c;
}

function index() {
  const groups = new Map<string, [string, Scene][]>();
  for (const [k, s] of Object.entries(SCENES)) { const g = groups.get(s.group) ?? []; g.push([k, s]); groups.set(s.group, g); }
  document.body.innerHTML = '';
  const root = document.createElement('div'); root.className = 'g-index';
  root.innerHTML = `<h1>FATE · UI Gallery</h1><p>Mock store · placeholder art &amp; audio · every screen and state of the overlay. Append <code>&amp;skip</code> to jump to a ceremony's final frame.</p>` +
    [...groups].map(([g, list]) => `<h2>${g}</h2><div class="g-grid">${list.map(([k, s]) => `<a href="#${k}">${s.title}</a>`).join('')}</div>`).join('');
  document.body.appendChild(root);
}

function boot() {
  const raw = location.hash.slice(1);
  if (!raw) { index(); return; }
  const [key, ...flags] = raw.split('&');
  const scene = SCENES[key];
  if (!scene) { index(); return; }
  document.body.innerHTML = '';
  document.body.classList.add('g-scene');
  if (scene.initial?.screen === 'game') document.body.appendChild(fakeWorld());
  const host = document.createElement('div'); host.id = 'ui-root'; document.body.appendChild(host);
  if (!flags.includes('shot')) {
    const nav = document.createElement('a'); nav.href = '#'; nav.className = 'g-nav'; nav.textContent = '☰ Scenes'; document.body.appendChild(nav);
  }
  const st = createMockStore(scene.initial);
  const ui = createUi();
  ui.mount(host, st, mockArt, createMockAudio());
  scene.run(st);
  setTimeout(() => { (window as unknown as { __galleryReady: boolean }).__galleryReady = true; }, 1200); // scripts/shot.mjs
  if (flags.includes('skip')) setTimeout(() => press(' '), 250);
  (window as unknown as { __fate: unknown }).__fate = { store: st, ui };
}
window.addEventListener('hashchange', () => location.reload());
boot();
