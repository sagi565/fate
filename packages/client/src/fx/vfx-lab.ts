/// <reference types="vite/client" />
// VFX Lab (open /vfx-lab.html?section=motion|trail|impact|cast|names[&names=Thor,Pikachu]).
// A grid of tiny arenas, each firing one skill signature at a training dummy, so every motion,
// trail, impact and cast flourish — and the forged skills of real names — can be compared side by side.
// Automation: window.__lab.fire() fires every cell at once; ?manual stops the auto loop.
import Phaser from 'phaser';
import { analyzeName } from '@fate/name-engine';
import { forgeJob, neutralDeeds } from '@fate/skill-forge';
import type { DamageEvent, EffectComponent, Element, Facing, NameGenome, S2C, SkillDef, SkillVisual } from '@fate/shared';
import { fx } from './index';
import { art } from '../art/index';
import { fontsReady } from '../core/fonts';
import { GallerySim, type SimActor } from './gallery-sim';
import { CASTS, IMPACTS, MOTIONS, TRAILS, resolveSkillStyle } from './style';
import { elementStyle, toCss } from './color';
import { defaultParticle } from './kit';

type LabSkill = Pick<SkillDef, 'id' | 'name' | 'visual' | 'components' | 'element' | 'kind'>;
interface Cell { i: number; x: number; y: number; w: number; h: number; skill: LabSkill; label: string; genome?: NameGenome; me: SimActor; foe: SimActor; sim: GallerySim; sprite?: Phaser.GameObjects.Sprite; dummy?: Phaser.GameObjects.Image }

const q = new URLSearchParams(location.search);
const SECTION = q.get('section') ?? 'motion';
const MANUAL = q.has('manual');
const Z = Number(q.get('zoom') ?? 1.25);
const CW = 360, CH = SECTION === 'names' ? 150 : 140, FEET = CH - 18;

const proj = (o: Partial<Extract<EffectComponent, { type: 'projectile' }>>): EffectComponent => ({
  type: 'projectile', visual: 'orb', speed: 380, count: 1, spreadDeg: 0, pierce: 0, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 1200, size: 1, damagePct: 120, ...o,
});

function visualFor(el: Element, extra: Partial<SkillVisual>): SkillVisual {
  const e = elementStyle(el);
  return { primary: toCss(e.main), secondary: toCss(e.light), glow: toCss(e.light), particle: defaultParticle(el), sfx: 'whoosh', vary: 0, ...extra } as SkillVisual;
}

const ELS: { el: Element; base: Extract<EffectComponent, { type: 'projectile' }>['visual'] }[] = [
  { el: 'fire', base: 'fireball' }, { el: 'ice', base: 'shard' }, { el: 'lightning', base: 'orb' },
];

function buildSkills(): { skill: LabSkill; label: string; genome?: NameGenome }[] {
  const out: { skill: LabSkill; label: string; genome?: NameGenome }[] = [];
  const mk = (id: string, el: Element, base: Extract<EffectComponent, { type: 'projectile' }>['visual'], v: Partial<SkillVisual>, comps?: EffectComponent[]): LabSkill =>
    ({ id, name: id, element: el, kind: 'active', visual: visualFor(el, v), components: comps ?? [proj({ visual: base, speed: 330 })] });
  if (SECTION === 'motion') {
    for (const m of MOTIONS) for (const { el, base } of ELS) out.push({ skill: mk(`m:${m}:${el}`, el, base, { motion: m, trail: 'ribbon', impact: 'burst', cast: 'none' }), label: `motion ${m} · ${el}` });
  } else if (SECTION === 'trail') {
    for (const t of TRAILS) for (const { el, base } of ELS) out.push({ skill: mk(`t:${t}:${el}`, el, base, { motion: 'straight', trail: t, impact: 'ring', cast: 'none' }, [proj({ visual: base, speed: 230 })]), label: `trail ${t} · ${el}` });
  } else if (SECTION === 'impact') {
    const els: Element[] = ['fire', 'water', 'light'];
    for (const im of IMPACTS) for (const el of els) out.push({ skill: mk(`i:${im}:${el}`, el, 'orb', { motion: 'straight', trail: 'none', impact: im, cast: 'none' }, [proj({ visual: 'orb', speed: 700 })]), label: `impact ${im} · ${el}` });
  } else if (SECTION === 'cast') {
    const els: Element[] = ['fire', 'nature', 'void'];
    for (const c of CASTS) for (const el of els) out.push({ skill: mk(`c:${c}:${el}`, el, 'orb', { motion: 'straight', trail: 'ribbon', impact: 'burst', cast: c }, [proj({ visual: 'orb', speed: 260 })]), label: `cast ${c} · ${el}` });
  } else if (SECTION === 'melee') {
    const kinds: [Element, 'slash' | 'fist' | 'blade'][] = [['fire', 'slash'], ['lightning', 'fist'], ['void', 'blade']];
    for (const m of ['straight', 'spin', 'blink', 'erupt', 'rain', 'chain', 'wave', 'orbit'] as const) for (const [el, vb] of kinds) {
      const comps: EffectComponent[] = [{ type: 'melee', visual: vb, range: 70, width: 50, hits: vb === 'fist' ? 3 : 2, damagePct: 100, knockback: 20, lunge: 0 }];
      out.push({ skill: mk(`me:${m}:${el}`, el, 'orb', { motion: m, cast: 'none' }, comps), label: `melee ${m} · ${vb} · ${el}` });
    }
  } else {
    const names = q.get('names')?.split(',').map((s) => s.trim()).filter(Boolean) ?? ['Thor', 'Pikachu', 'Messi', 'Goku', 'Naruto', 'Elsa', 'Gandalf', 'Batman'];
    for (const n of names) {
      const g = analyzeName(n);
      const a = forgeJob({ genome: g, jobIndex: 0, rank: g.birthRank, rankPower: g.rankPower, level: 1, deeds: neutralDeeds() } as never);
      const all = [...a.newSkills], jobs = Number(q.get('jobs') ?? 1), per = Number(q.get('per') ?? 4);
      for (let j = 1; j <= jobs; j++) all.push(...forgeJob({ genome: g, jobIndex: j, rank: g.birthRank, rankPower: g.rankPower, level: [1, 10, 30, 60, 100, 150][j], deeds: neutralDeeds(), previousSkills: [...all] } as never).newSkills);
      const skills = all.filter((s) => s.kind !== 'passive').slice(0, per);
      while (skills.length % 4 && skills.length) skills.push(skills[skills.length - 1]);
      for (const s of skills) out.push({ skill: s, label: `${g.display} · ${s.name}`, genome: g });
    }
  }
  const only = q.get('only');
  return only ? out.filter((o) => new RegExp(only, 'i').test(o.label)) : out;
}

const COLS = SECTION === 'names' ? 4 : 3;

class LabScene extends Phaser.Scene {
  cells: Cell[] = [];
  constructor() { super('lab'); }

  create(): void {
    const list = buildSkills();
    const rows = Math.ceil(list.length / COLS);
    this.cameras.main.setZoom(Z).setOrigin(0, 0).setScroll(0, 0).setBackgroundColor('#0c0a14');
    const g = this.add.graphics().setDepth(-50);
    list.forEach((it, i) => {
      const cx = (i % COLS) * CW, cy = Math.floor(i / COLS) * CH;
      const top = Phaser.Display.Color.HexStringToColor(['#231b3c', '#1b2440', '#2a1d30'][(i + Math.floor(i / COLS)) % 3]).color;
      g.fillGradientStyle(top, top, 0x3a2f52, 0x3a2f52, 1).fillRect(cx + 1, cy + 1, CW - 2, FEET - 1);
      g.fillStyle(0x2a2030, 1).fillRect(cx + 1, cy + FEET, CW - 2, CH - FEET - 1);
      g.fillStyle(0x5a8a4a, 1).fillRect(cx + 1, cy + FEET, CW - 2, 2);
      const me: SimActor = { id: `c${i}`, x: cx + 60, y: cy + FEET, facing: 1, hp: 1e9, maxHp: 1e9 };
      const foe: SimActor = { id: `f${i}`, x: cx + 290, y: cy + FEET, facing: -1, hp: 1e9, maxHp: 1e9 };
      const sim = new GallerySim(me, [foe], (ev) => this.onDamage(ev));
      const cell: Cell = { i, x: cx, y: cy, w: CW, h: CH, skill: it.skill, label: it.label, genome: it.genome, me, foe, sim };
      this.cells.push(cell);
      const st = resolveSkillStyle(it.skill);
      const t2 = `${st.motion} · ${st.trail} · ${st.impact} · ${st.cast} · pose ${st.pose}`;
      this.add.text(cx + 6, cy + 4, it.label, { fontFamily: 'Nunito, sans-serif', fontSize: '9px', color: '#f4d890' }).setResolution(3).setDepth(2000);
      this.add.text(cx + 6, cy + 15, t2, { fontFamily: 'Nunito, sans-serif', fontSize: '7px', color: '#b8a8d8' }).setResolution(3).setDepth(2000);
      // caster
      const gen = it.genome ?? analyzeName(['Lumen', 'Kai', 'Rhea'][i % 3]);
      try {
        const key = art.ensureCharacter(this, { appearance: gen.appearance, palette: gen.palette, elements: gen.elements, rank: gen.birthRank, rankPower: gen.rankPower, flags: gen.flags });
        const spr = this.add.sprite(me.x, me.y + 3, key).setOrigin(0.5, 1).setDepth(240);
        if (this.anims.exists(`${key}:idle`)) spr.play(`${key}:idle`);
        cell.sprite = spr;
      } catch (e) { console.warn(e); }
      this.add.ellipse(me.x, me.y + 1, 18, 5, 0x000000, 0.3).setDepth(170);
      cell.dummy = this.add.image(foe.x, foe.y + 1, dummyTexture(this)).setOrigin(0.5, 1).setDepth(200);
      this.add.ellipse(foe.x, foe.y + 1, 20, 5, 0x000000, 0.3).setDepth(170);
    });
    g.lineStyle(1, 0x000000, 0.6);
    for (let c = 0; c <= COLS; c++) g.lineBetween(c * CW, 0, c * CW, rows * CH);
    for (let r = 0; r <= rows; r++) g.lineBetween(0, r * CH, COLS * CW, r * CH);

    fx.attach(this, (id) => this.resolve(id));
    fx.useArt(art);
    fx.setLocalPlayer('c0');
    fx.configure({ shake: false });
    fx.setGroundProbe((x, y) => { const r = Math.floor(y / CH); return r >= 0 ? r * CH + FEET : undefined; });
    if (!MANUAL) { this.fire(); this.time.addEvent({ delay: 2600, loop: true, callback: () => this.fire() }); }
  }

  resolve(id: string): { x: number; y: number; facing: Facing; sprite?: Phaser.GameObjects.Sprite } | undefined {
    const i = Number(id.slice(1));
    const c = this.cells[i];
    if (!c) return undefined;
    if (id[0] === 'c') return { x: c.me.x, y: c.me.y, facing: 1, sprite: c.sprite };
    if (id[0] === 'f') return { x: c.foe.x, y: c.foe.y, facing: -1 };
    return undefined;
  }

  onDamage(ev: DamageEvent[]): void {
    fx.damage(ev);
    for (const e of ev) {
      const c = this.cells[Number(e.targetId.slice(1))];
      if (c?.dummy) this.tweens.add({ targets: c.dummy, angle: { from: 8, to: 0 }, duration: 360, ease: 'Elastic.easeOut' });
    }
  }

  fire(): void {
    for (const c of this.cells) this.cast(c);
  }

  cast(c: Cell): void {
    const sk = c.skill, me = c.me, bodyY = me.y - 22;
    const aimX = c.foe.x, aimY = c.foe.y - 22;
    const msg: Extract<S2C, { t: 'skillFx' }> = { t: 'skillFx', casterId: me.id, skillId: sk.id, x: me.x, y: me.y, facing: 1, aimX, aimY, skill: sk };
    const spr = c.sprite;
    if (spr) {
      const key = spr.texture.key, pose = `${key}:pose:${resolveSkillStyle(sk).pose}`;
      const melee = sk.components.some((k) => k.type === 'melee' || k.type === 'dash');
      const anim = this.anims.exists(pose) ? pose : `${key}:${melee ? 'attack' : 'cast'}`;
      if (this.anims.exists(anim)) { spr.play(anim); spr.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => { if (this.anims.exists(`${key}:idle`)) spr.play(`${key}:idle`); }); }
    }
    fx.playSkill(msg);
    const len = Math.hypot(aimX - me.x, aimY - bodyY) || 1, dx = (aimX - me.x) / len, dy = (aimY - bodyY) / len;
    sk.components.forEach((k, i) => {
      const later = (fn: () => void) => this.time.delayedCall(i * 45, fn);
      switch (k.type) {
        case 'projectile': later(() => c.sim.castProjectile(me.id, { ...k, lifetimeMs: Math.min(k.lifetimeMs, 2000) }, me.x, bodyY, dx, dy, sk.visual.primary, sk.element)); break;
        case 'summon': later(() => c.sim.castSummon(me.id, { ...k, durationMs: Math.min(k.durationMs, 2400), count: Math.min(2, k.count) }, me.x, me.y, 1, sk.visual.primary, sk.element)); break;
        case 'zone': later(() => {
          const x = k.placement === 'target' ? aimX : k.placement === 'front' ? me.x + Math.min(120, k.radius + 30) : me.x;
          c.sim.castZone(me.id, { ...k, radius: Math.min(k.radius, 90), durationMs: Math.min(k.durationMs, 2200) }, x, me.y, sk.visual.primary, sk.element);
        }); break;
        case 'melee': c.sim.meleeHits(me.id, me.x, 1, Math.max(k.range, 230), k.hits, sk.element, Math.min(95, 300 / Math.max(1, k.hits)), (ev) => this.onDamage(ev)); break;
        default: break;
      }
    });
  }

  update(time: number, dt: number): void {
    const P: Parameters<typeof fx.syncProjectiles>[0] = [], S: Parameters<typeof fx.syncSummons>[0] = [], Zs: Parameters<typeof fx.syncZones>[0] = [];
    let a = 1;
    for (const c of this.cells) {
      c.sim.update(dt);
      P.push(...c.sim.snap.projectiles); S.push(...c.sim.snap.summons); Zs.push(...c.sim.snap.zones);
      a = c.sim.alpha();
    }
    fx.syncProjectiles(P, a); fx.syncSummons(S, a); fx.syncZones(Zs);
    fx.update(time, dt);
  }
}

function dummyTexture(scene: Phaser.Scene): string {
  const key = 'lab-dummy';
  if (scene.textures.exists(key)) return key;
  const c = scene.textures.createCanvas(key, 26, 42)!;
  const x = c.getContext();
  x.fillStyle = '#6a4428'; x.fillRect(11, 18, 4, 24);
  x.fillStyle = '#d8b060';
  x.beginPath(); x.ellipse(13, 22, 9, 10, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(13, 9, 6.5, 0, Math.PI * 2); x.fill();
  x.fillRect(1, 17, 24, 4);
  x.fillStyle = '#8a3a2a'; x.fillRect(4, 26, 18, 2);
  c.refresh();
  return key;
}

// Virtual clock for deterministic captures: advance(ms) steps the game at 60 fps with performance.now() following along.
const realNow = performance.now.bind(performance);
let virt: number | null = null;
performance.now = () => virt ?? realNow();

async function main(): Promise<void> {
  await fontsReady();
  const n = buildSkills().length, rows = Math.ceil(n / COLS);
  const scene = new LabScene();
  const game = new Phaser.Game({
    type: Phaser.WEBGL, parent: 'stage', width: COLS * CW * Z, height: rows * CH * Z, backgroundColor: '#0c0a14',
    scene: [scene], render: { antialias: true, roundPixels: false, preserveDrawingBuffer: true },
  });
  const nav = document.getElementById('nav');
  if (nav) nav.innerHTML = ['motion', 'trail', 'impact', 'cast', 'melee', 'names'].map((s) => `<a href="?section=${s}" class="${s === SECTION ? 'on' : ''}">${s}</a>`).join('');
  const lab = {
    fire: () => scene.fire(), pause: () => scene.scene.pause(), resume: () => scene.scene.resume(), game, scene, fx,
    /** Freeze the real loop and simulate `ms` of game time at 60 fps (deterministic screenshots). */
    advance: (ms: number) => {
      game.loop.sleep();
      if (virt === null) virt = realNow();
      for (let t = 0; t < ms; t += 1000 / 60) { virt += 1000 / 60; game.step(virt, 1000 / 60); }
    },
  };
  (window as unknown as { __lab: typeof lab }).__lab = lab;
  const wait = () => { if (scene.cells.length) (window as unknown as { __labReady: boolean }).__labReady = true; else setTimeout(wait, 50); };
  wait();
}

void main();
