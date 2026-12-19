/// <reference types="vite/client" />
// FX & audio sandbox: a small dusk meadow, a caster, training dummies and buttons for every effect.
import Phaser from 'phaser';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import type { ArtApi } from '../contracts';
import type { DamageEvent, Element, Facing, NameGenome, Rank, S2C, WorldEventSnap } from '@fate/shared';
import { fx } from './index';
import { audio } from '../audio/index';
import { THEMES } from '../audio/music';
import { RECIPES } from '../audio/sfx';
import { GallerySim, type SimActor } from './gallery-sim';
import { SAMPLE_SKILLS, type SampleSkill } from './gallery-skills';
import { PixelBuf } from './pixel';
import { fallbackArt } from '../core/fallbacks/art';
import { fallbackAnalyzeName } from '../core/fallbacks/genome';

const W = 640, H = 360, ZOOM = 2, GROUND = 296, WORLD_W = 760;

const artMods = import.meta.glob('../art/index.ts');
const nameMods = import.meta.glob('../../../name-engine/src/index.ts');

let art: ArtApi = fallbackArt;
let analyze: (n: string) => NameGenome = fallbackAnalyzeName;

async function loadSiblings(): Promise<void> {
  for (const l of Object.values(artMods)) {
    try {
      const ns = (await l()) as Record<string, unknown>;
      const cand = (ns.art ?? ns.default) as ArtApi | undefined;
      if (cand && typeof cand.ensureCharacter === 'function') { art = cand; fx.useArt(cand); }
    } catch (e) { console.warn('[gallery] art failed to load', e); }
  }
  for (const l of Object.values(nameMods)) {
    try {
      const ns = (await l()) as Record<string, unknown>;
      if (typeof ns.analyzeName === 'function') analyze = ns.analyzeName as (n: string) => NameGenome;
    } catch { /* fallback */ }
  }
}

// ------------------------------------------------------------------ scene
class GalleryScene extends Phaser.Scene {
  sim!: GallerySim;
  me!: SimActor;
  foes: SimActor[] = [];
  meSprite!: Phaser.GameObjects.Sprite;
  foeSprites = new Map<string, Phaser.GameObjects.Sprite>();
  auraOff: (() => void) | null = null;
  casterName = 'Messi';
  dashTween: Phaser.Tweens.Tween | null = null;

  constructor() { super('gallery'); }

  create(): void {
    const cam = this.cameras.main;
    cam.setZoom(ZOOM).setOrigin(0, 0);
    cam.setScroll(40, 0);
    this.drawBackdrop();

    this.me = { id: 'me', x: 170, y: GROUND, facing: 1, hp: 1000, maxHp: 1000 };
    this.foes = [
      { id: 'd1', x: 330, y: GROUND, facing: -1, hp: 5000, maxHp: 5000 },
      { id: 'd2', x: 392, y: GROUND, facing: -1, hp: 5000, maxHp: 5000 },
      { id: 'boss', x: 476, y: GROUND, facing: -1, hp: 50000, maxHp: 50000, boss: true },
    ];
    this.meSprite = this.add.sprite(this.me.x, GROUND + 3, '__DEFAULT').setOrigin(0.5, 1).setDepth(240);
    this.setCaster('Messi');
    for (const f of this.foes) {
      const s = this.add.sprite(f.x, GROUND + 1, dummyTexture(this, !!f.boss)).setOrigin(0.5, 1).setDepth(200);
      if (f.boss) s.setScale(1);
      this.foeSprites.set(f.id, s);
      this.add.ellipse(f.x, GROUND + 1, f.boss ? 34 : 20, 5, 0x000000, 0.28).setDepth(170);
    }
    this.add.ellipse(this.me.x, GROUND + 1, 18, 5, 0x000000, 0.28).setDepth(170).setName('meShadow');

    this.sim = new GallerySim(this.me, this.foes, (ev) => this.onDamage(ev));
    fx.attach(this, (id) => this.resolve(id));
    fx.useAudio(audio);
    fx.setLocalPlayer('me');
    fx.setGroundProbe(() => GROUND);
    audio.setListener(cam.scrollX + W / 2, W);
    this.input.keyboard?.on('keydown-SPACE', () => runSkill(SAMPLE_SKILLS[0]));
  }

  resolve(id: string): { x: number; y: number; facing: Facing; sprite?: Phaser.GameObjects.Sprite; boss?: boolean } | undefined {
    if (id === 'me') return { x: this.me.x, y: this.me.y, facing: this.me.facing, sprite: this.meSprite };
    const f = this.foes.find((a) => a.id === id);
    if (f) return { x: f.x, y: f.y, facing: f.facing, sprite: this.foeSprites.get(id), boss: f.boss, height: f.boss ? 64 : 40 } as never;
    return undefined;
  }

  setCaster(name: string): void {
    this.casterName = name;
    const g = analyze(name);
    try {
      const key = art.ensureCharacter(this, { appearance: g.appearance, palette: g.palette, elements: g.elements, rank: g.birthRank, rankPower: g.rankPower, flags: g.flags });
      this.meSprite.setTexture(key);
      if (this.anims.exists(`${key}:idle`)) this.meSprite.play(`${key}:idle`);
    } catch (e) { console.warn(e); }
  }

  playAnim(state: string): void {
    const key = this.meSprite.texture.key;
    if (this.anims.exists(`${key}:${state}`)) {
      this.meSprite.play(`${key}:${state}`);
      this.meSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => { if (this.anims.exists(`${key}:idle`)) this.meSprite.play(`${key}:idle`); });
    }
  }

  onDamage(ev: DamageEvent[]): void {
    if (!ev.length) return;
    fx.damage(ev);
    const crit = ev.some((e) => e.crit);
    audio.sfx(crit ? 'crit' : 'hit', { x: ev[0].x, volume: 0.8 });
    for (const e of ev) {
      const s = this.foeSprites.get(e.targetId);
      if (s) this.tweens.add({ targets: s, angle: { from: 9 * (Math.random() < 0.5 ? -1 : 1), to: 0 }, duration: 380, ease: 'Elastic.easeOut' });
    }
  }

  drawBackdrop(): void {
    // sky gradient + stars + moon, two mountain bands, hills with tree silhouettes, grass ground
    const sky = this.textures.createCanvas('g-sky', 8, H)!;
    const c = sky.getContext();
    const grd = c.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#1a1438'); grd.addColorStop(0.45, '#4a3a78'); grd.addColorStop(0.72, '#c0708a'); grd.addColorStop(0.86, '#f0b080'); grd.addColorStop(1, '#f8d8a0');
    c.fillStyle = grd; c.fillRect(0, 0, 8, H); sky.refresh();
    this.add.image(0, 0, 'g-sky').setOrigin(0).setScrollFactor(0).setDisplaySize(W, H).setDepth(-100);
    for (let i = 0; i < 60; i++) this.add.rectangle(Math.random() * W, Math.random() * H * 0.45, 1, 1, 0xfff6e0, 0.4 + Math.random() * 0.6).setScrollFactor(0).setDepth(-99);
    const moon = this.add.circle(W * 0.18, 64, 16, 0xfff0d0).setScrollFactor(0.05).setDepth(-98);
    this.add.circle(moon.x, moon.y, 34, 0xfff0d0, 0.08).setScrollFactor(0.05).setDepth(-98);
    const ridge = (key: string, base: number, amp: number, color: string, seed: number, depth: number, sf: number, trees: boolean) => {
      const w = WORLD_W + 200, cv = this.textures.createCanvas(key, w, H)!, x = cv.getContext();
      x.fillStyle = color;
      for (let i = 0; i < w; i++) {
        const h = base - (Math.sin(i * 0.011 + seed) * amp + Math.sin(i * 0.031 + seed * 2) * amp * 0.4 + Math.sin(i * 0.07 + seed) * amp * 0.12);
        x.fillRect(i, Math.round(h), 1, H - Math.round(h));
        if (trees && i % 9 === 0 && Math.sin(i * 1.7 + seed) > 0.1) {
          const th = 8 + Math.abs(Math.sin(i * 3.1)) * 10;
          for (let k = 0; k < th; k++) x.fillRect(i - Math.round((th - k) / 3.2), Math.round(h - k), Math.round((th - k) / 1.6) + 1, 1);
        }
      }
      cv.refresh();
      this.add.image(-100, 0, key).setOrigin(0).setScrollFactor(sf).setDepth(depth);
    };
    ridge('g-m1', 206, 26, '#5a4a7e', 1, -90, 0.2, false);
    ridge('g-m2', 236, 18, '#3e3462', 4, -80, 0.4, true);
    ridge('g-m3', 268, 10, '#2a2448', 7, -70, 0.7, true);
    // ground: grass lip + dirt with pixel texture
    const gw = WORLD_W, gh = H - GROUND;
    const gb = new PixelBuf(gw, gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      if (y < 3) gb.px(x, y, y === 0 ? 0x8ad860 : 0x5ab040);
      else if (y < 5 && (x * 7 + y) % 5 > 1) gb.px(x, y, 0x3a8a3a);
      else gb.px(x, y, Math.abs(n) > 0.85 ? 0x5a3a30 : y > 30 ? 0x2a1c24 : 0x3e2a2e);
    }
    for (let x = 0; x < gw; x += 3) if (Math.sin(x * 0.7) > 0.4) gb.px(x, -1 + 1, 0xb0f080);
    this.textures.addCanvas('g-ground', gb.toCanvas());
    this.add.image(0, GROUND, 'g-ground').setOrigin(0, 0).setDepth(100);
    for (let x = 0; x < WORLD_W; x += 4) {
      if (Math.sin(x * 0.37) > 0.55) this.add.rectangle(x, GROUND, 1, 2 + Math.round(Math.abs(Math.sin(x)) * 3), 0x7ac850).setOrigin(0, 1).setDepth(101);
    }
  }

  update(time: number, dt: number): void {
    this.sim.update(dt);
    const a = this.sim.alpha();
    fx.syncProjectiles(this.sim.snap.projectiles, a);
    fx.syncSummons(this.sim.snap.summons, a);
    fx.syncZones(this.sim.snap.zones);
    fx.update(time, dt);
    this.meSprite.setPosition(this.me.x, GROUND + 3).setFlipX(this.me.facing < 0);
    const sh = this.children.getByName('meShadow') as Phaser.GameObjects.Ellipse | null;
    sh?.setPosition(this.me.x, GROUND + 1);
    stats.textContent = `particles ${fx.particleCount} · ${Math.round(this.game.loop.actualFps)} fps · music: ${audio.currentTheme ?? '—'}`;
  }
}

function dummyTexture(scene: Phaser.Scene, boss: boolean): string {
  const key = boss ? 'g-dummy-boss' : 'g-dummy';
  if (scene.textures.exists(key)) return key;
  const s = boss ? 1.6 : 1, w = Math.round(26 * s), h = Math.round(42 * s);
  const b = new PixelBuf(w, h);
  const straw = boss ? 0x9a6ad8 : 0xd8b060, post = 0x6a4428, rope = 0x8a3a2a;
  b.rect(Math.round(w / 2 - 1.5 * s), Math.round(18 * s), Math.round(3 * s), h - Math.round(18 * s), post);
  b.ellipse(w / 2, 22 * s, 9 * s, 10 * s, straw).ellipse(w / 2, 9 * s, 6.5 * s, 6.5 * s, straw);
  b.rect(Math.round(w / 2 - 12 * s), Math.round(17 * s), Math.round(24 * s), Math.round(4 * s), straw);
  b.rect(Math.round(w / 2 - 9 * s), Math.round(26 * s), Math.round(18 * s), Math.round(2 * s), rope).rect(Math.round(w / 2 - 6 * s), Math.round(14 * s), Math.round(12 * s), Math.round(1.5 * s), rope);
  b.rect(Math.round(w / 2 - 3 * s), Math.round(8 * s), Math.round(1.5 * s), Math.round(2 * s), 0x2a1a1a).rect(Math.round(w / 2 + 2 * s), Math.round(8 * s), Math.round(1.5 * s), Math.round(2 * s), 0x2a1a1a);
  if (boss) b.poly([[w / 2 - 7, 3], [w / 2 - 4, -1 + 1], [w / 2, 3], [w / 2 + 4, 0], [w / 2 + 7, 3], [w / 2 + 6, 6], [w / 2 - 6, 6]], 0xf0c030);
  b.finish();
  scene.textures.addCanvas(key, b.toCanvas());
  return key;
}

// ------------------------------------------------------------------ actions
let scene: GalleryScene;
const stats = document.createElement('div');

function runSkill(sk: SampleSkill): void {
  const sc = scene;
  if (sc.casterName !== sk.caster) sc.setCaster(sk.caster);
  audio.unlock();
  const me = sc.me;
  me.facing = 1;
  const boss = sc.foes[2];
  const bodyY = me.y - 22;
  let aimX = me.x + 200, aimY = bodyY + (sk.aimUp ?? 0) * 200;
  if (sk.components.some((c) => c.type === 'zone' && c.placement === 'target')) { aimX = boss.x; aimY = boss.y; }
  const msg: Extract<S2C, { t: 'skillFx' }> = {
    t: 'skillFx', casterId: 'me', skillId: sk.id, x: me.x, y: me.y, facing: 1, aimX, aimY,
    skill: { id: sk.id, name: sk.name, visual: sk.visual, components: sk.components, element: sk.element, kind: sk.kind },
  };
  sc.playAnim(sk.components.some((c) => c.type === 'melee' || c.type === 'dash') ? 'attack' : 'cast');
  fx.playSkill(msg);
  audio.sfx(sk.visual.sfx, { x: me.x });
  const dirLen = Math.hypot(aimX - me.x, aimY - bodyY) || 1;
  const dx = (aimX - me.x) / dirLen, dy = (aimY - bodyY) / dirLen;
  sk.components.forEach((c, i) => {
    const later = (fn: () => void) => sc.time.delayedCall(i * 45, fn);
    switch (c.type) {
      case 'projectile': later(() => sc.sim.castProjectile('me', c, me.x, bodyY, dx, dy, sk.visual.primary, sk.element)); break;
      case 'summon': later(() => sc.sim.castSummon('me', c, me.x, me.y, me.facing, sk.visual.primary, sk.element)); break;
      case 'zone': later(() => {
        const x = c.placement === 'target' ? aimX : c.placement === 'front' ? me.x + me.facing * (c.radius + 30) : me.x;
        sc.sim.castZone('me', c, x, me.y, sk.visual.primary, sk.element);
      }); break;
      case 'melee': sc.sim.meleeHits('me', me.x, me.facing, c.visual === 'beam' ? c.range : c.range, c.hits, sk.element, Math.min(95, 300 / c.hits), (ev) => sc.onDamage(ev)); break;
      case 'dash': {
        const start = me.x, end = Math.min(WORLD_W - 40, me.x + me.facing * c.distance);
        sc.tweens.add({ targets: me, x: end, duration: Math.max(120, Math.min(340, c.distance / 1.1)), ease: 'Cubic.easeOut' });
        sc.time.delayedCall(140, () => sc.onDamage(sc.foes.filter((f) => f.x > start && f.x < end + 10).map((f) => ({ targetId: f.id, sourceId: 'me', amount: 1400, crit: Math.random() < 0.3, element: sk.element, x: f.x, y: f.y - 22, status: 'shock' as const }))));
        sc.time.delayedCall(1400, () => sc.tweens.add({ targets: me, x: start, duration: 500, ease: 'Sine.easeInOut' }));
        break;
      }
      case 'heal': sc.time.delayedCall(150, () => sc.onDamage([{ targetId: 'me', sourceId: 'me', amount: 640, crit: false, element: sk.element, heal: true, x: me.x, y: me.y - 22 }])); break;
      default: break;
    }
  });
}

function hit(kind: 'normal' | 'crit' | 'multi' | 'boss' | 'hurt' | 'heal' | 'elements' | 'miss'): void {
  const sc = scene;
  const d = sc.foes[0], b = sc.foes[2];
  const ev = (t: SimActor, amount: number, crit: boolean, element = 'none', extra: Partial<DamageEvent> = {}): DamageEvent => ({ targetId: t.id, sourceId: 'me', amount, crit, element, x: t.x, y: t.y - 22, ...extra });
  switch (kind) {
    case 'normal': sc.onDamage([ev(d, 1234, false)]); break;
    case 'crit': sc.onDamage([ev(d, 4821, true, 'fire', { status: 'burn' })]); break;
    case 'boss': sc.onDamage([ev(b, 98765, true, 'lightning')]); break;
    case 'miss': sc.onDamage([ev(d, 0, false)]); break;
    case 'multi': for (let i = 0; i < 6; i++) sc.time.delayedCall(i * 70, () => sc.onDamage([ev(d, 800 + Math.round(Math.random() * 900), i === 5, 'none')])); break;
    case 'hurt': sc.onDamage([{ targetId: 'me', sourceId: 'd1', amount: 312, crit: false, element: 'dark', x: sc.me.x, y: sc.me.y - 22 }]); break;
    case 'heal': sc.onDamage([{ targetId: 'me', sourceId: 'me', amount: 520, crit: false, element: 'nature', heal: true, x: sc.me.x, y: sc.me.y - 22 }]); break;
    case 'elements': {
      const els: Element[] = ['fire', 'water', 'ice', 'lightning', 'nature', 'dark', 'light', 'earth', 'wind', 'void', 'metal', 'spirit'];
      els.forEach((el, i) => sc.time.delayedCall(i * 110, () => sc.onDamage([ev(sc.foes[i % 3], 300 + i * 111, i % 4 === 3, el)])));
      break;
    }
  }
}

function setAura(rank: Rank | null): void {
  scene.auraOff?.();
  scene.auraOff = rank ? fx.rankAura(scene.meSprite, rank, 80, rank === 'S' ? '#ffe070' : '#f0a030') : null;
}

function weather(w: WorldEventSnap['weather'] | null, phase: 'omen' | 'start' = 'start'): void {
  if (!w) { fx.worldEvent(null, 'end'); audio.music('town_hearthmere'); return; }
  const evt: WorldEventSnap = { id: 'e1', templateId: w, title: w, description: '', tier: 'regional', mapId: 'gallery', startsAt: Date.now(), endsAt: Date.now() + 60000, participants: [], weather: w };
  fx.worldEvent(evt, phase);
  if (phase === 'start') audio.music(`event:${w}`);
}

const leitmotifGenome = (name: string) => { const g = analyze(name); return { seed: g.seed, temperament: g.temperament, elements: g.elements }; };

// ------------------------------------------------------------------ UI
interface Btn { label: string; run: () => void; hint?: string }
function section(title: string, buttons: Btn[]): HTMLElement {
  const s = document.createElement('section');
  const h = document.createElement('h3'); h.textContent = title; s.appendChild(h);
  const row = document.createElement('div'); row.className = 'btns';
  for (const b of buttons) {
    const el = document.createElement('button');
    el.textContent = b.label; if (b.hint) el.title = b.hint;
    el.onclick = () => { audio.unlock(); b.run(); };
    row.appendChild(el);
  }
  s.appendChild(row);
  return s;
}

function buildUi(): void {
  const panel = document.getElementById('panel')!;
  panel.appendChild(section('Skills', SAMPLE_SKILLS.map((sk) => ({ label: `${sk.caster} · ${sk.name}`, run: () => runSkill(sk), hint: sk.blurb }))));
  panel.appendChild(section('Hits & numbers', [
    { label: 'Hit', run: () => hit('normal') }, { label: 'Crit + burn', run: () => hit('crit') }, { label: 'Multi-hit stack', run: () => hit('multi') },
    { label: 'Boss crit', run: () => hit('boss') }, { label: 'Elements', run: () => hit('elements') }, { label: 'Miss', run: () => hit('miss') },
    { label: 'I get hurt', run: () => hit('hurt') }, { label: 'Heal', run: () => hit('heal') },
  ]));
  panel.appendChild(section('Moments', [
    { label: 'Level up', run: () => { fx.levelUp(scene.me.x, scene.me.y); audio.sfx('levelup'); } },
    { label: 'Death puff', run: () => { const f = scene.foes[1]; fx.death(f.x, f.y, '#d8b060'); audio.sfx('death', { x: f.x }); } },
    { label: 'Hit-stop 120ms', run: () => fx.hitStop(120) }, { label: 'Shake 8px', run: () => fx.shake(8, 500) },
    { label: 'Clear', run: () => { scene.sim.clear(); } },
  ]));
  panel.appendChild(section('Rank aura', [
    { label: 'S', run: () => setAura('S') }, { label: 'A', run: () => setAura('A') }, { label: 'B', run: () => setAura('B') }, { label: 'None', run: () => setAura(null) },
  ]));
  const ws: NonNullable<WorldEventSnap['weather']>[] = ['rain', 'snow', 'ash', 'petals', 'storm', 'eclipse', 'steam', 'stars'];
  panel.appendChild(section('World events', [
    ...ws.map((w) => ({ label: w, run: () => weather(w) })),
    { label: 'Omen (eclipse)', run: () => weather('eclipse', 'omen') }, { label: 'End event', run: () => weather(null) },
  ]));
  panel.appendChild(section('Music', [
    ...Object.keys(THEMES).map((k) => ({ label: THEMES[k].name, run: () => audio.music(k === 'event' ? 'event:clash' : k === 'town' ? 'town_hearthmere' : k) })),
    { label: 'Stop', run: () => audio.music(null) },
  ]));
  panel.appendChild(section('Leitmotifs', ['Messi', 'Tree', 'Naruto', 'God', 'Banana', 'Shadow', 'Aurora'].map((n) => ({ label: n, run: () => audio.leitmotif(leitmotifGenome(n)) }))));
  panel.appendChild(section('Sound effects', Object.keys(RECIPES).map((k) => ({ label: k, run: () => audio.sfx(k as never, { x: scene.me.x }) }))));
  const vol = document.createElement('section');
  vol.innerHTML = '<h3>Volume</h3>';
  for (const k of ['master', 'music', 'sfx'] as const) {
    const lab = document.createElement('label'); lab.className = 'vol';
    lab.innerHTML = `<span>${k}</span>`;
    const r = document.createElement('input'); r.type = 'range'; r.min = '0'; r.max = '1'; r.step = '0.01'; r.value = String(audio.getVolume(k));
    r.oninput = () => audio.setVolume(k, Number(r.value));
    lab.appendChild(r); vol.appendChild(lab);
  }
  panel.appendChild(vol);
  stats.className = 'stats';
  document.getElementById('stage-wrap')!.appendChild(stats);
}

async function main(): Promise<void> {
  await loadSiblings();
  scene = new GalleryScene();
  new Phaser.Game({
    type: Phaser.WEBGL, parent: 'stage', width: W * ZOOM, height: H * ZOOM, pixelArt: true, backgroundColor: '#0c0a14',
    scene: [scene], fps: { target: 60 }, render: { antialias: false, roundPixels: false, preserveDrawingBuffer: new URLSearchParams(location.search).has('capture') },
  });
  buildUi();
  // automation hooks for screenshots
  const api = {
    skill: (i: number | string) => runSkill(typeof i === 'number' ? SAMPLE_SKILLS[i] : SAMPLE_SKILLS.find((s) => s.id === i || s.caster === i)!),
    hit, weather, aura: setAura,
    levelUp: () => fx.levelUp(scene.me.x, scene.me.y),
    death: () => { const f = scene.foes[1]; fx.death(f.x, f.y, '#d8b060'); },
    ready: () => !!scene?.sim,
    scene: () => scene,
    fx,
    skills: SAMPLE_SKILLS.map((s) => s.id),
  };
  (window as unknown as { gallery: typeof api }).gallery = api;
}

void main();
