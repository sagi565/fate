// Rank auras: S = a living sheath of flame with orbiting comets and real light, A = slow wisps, B = a few motes.
// The aura belongs to the body but has its own inertia: it streams behind a runner, is dragged down by a
// jump and rolls out over the floor on landing.
import Phaser from 'phaser';
import type { Rank } from '@fate/shared';
import { FxCtx, pick, rnd } from './kit';
import { hexToInt, lighten, mix } from './color';
import { FLAME_FRAMES, PAINT, VAPOR_FRAMES } from './textures';
import { restScale } from './visuals';
import type { Ribbon } from './particles';

interface Tongue { img: Phaser.GameObjects.Image; u: number; tall: number; ph: number; fr: number }
interface Aura {
  target: Phaser.GameObjects.Sprite;
  rank: Rank; power: number; color: number; gold: number;
  back: Phaser.GameObjects.Image | null;   // big soft light behind the body
  floor: Phaser.GameObjects.Image;         // pool of light on the ground below
  tongues: Tongue[];
  /** the comet's path behind the body and, for its near half, in front of the legs */
  comet: Ribbon | null; cometFront: Ribbon | null;
  /** body height with no squash or stretch applied */
  h: number;
  x: number; y: number; vx: number; vy: number; fall: number; air: boolean; groundY: number; probe: number; pulse: number;
  acc: number; glint: number; t: number; owner: string; dead: boolean;
}

/** Only so many comets at once: each one is a draw call. */
const MAX_COMETS = 8;
let seq = 0;

export class AuraFx {
  private list: Aura[] = [];
  private comets = 0;
  constructor(private ctx: FxCtx) {}

  add(target: Phaser.GameObjects.Sprite, rank: Rank, rankPower: number, colorHex: string): () => void {
    if (rank !== 'S' && rank !== 'A' && rank !== 'B') return () => {};
    const { ctx } = this;
    const color = hexToInt(colorHex, 0xffd84a);
    const gold = rank === 'S' ? mix(0xffc23a, color, 0.3) : rank === 'A' ? mix(0xf0a030, color, 0.5) : mix(0x9a6be0, color, 0.5);
    const mk = (key: string, frame: string, layer: 'behind' | 'ground') => {
      const i = ctx.scene.make.image({ x: target.x, y: target.y, key, frame }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(gold).setAlpha(0);
      ctx.p.layers[layer].add(i);
      return i;
    };
    const S = rank === 'S', n = S ? 7 : rank === 'A' ? 4 : 0;
    const tongues: Tongue[] = [];
    for (let i = 0; i < n; i++) {
      const u = -1 + (2 * i) / (n - 1), img = mk(PAINT, S ? 'flame0' : 'vapor0', 'behind').setOrigin(0.5, 1);
      const tip = S ? mix(gold, color, 0.7) : color, base = S ? lighten(gold, 0.4) : lighten(gold, 0.1);
      // painted over the scenery, not added to it: gold stays gold in daylight and never piles up to white
      if (S) img.setBlendMode(Phaser.BlendModes.NORMAL);
      img.setTint(tip, tip, base, base);
      tongues.push({ img, u, tall: rnd(0.85, 1.15) * (1 - Math.abs(u) * 0.3), ph: i * 1.7 + rnd(0, 0.8), fr: 0 });
    }
    const a: Aura = {
      target, rank, power: Math.max(0, Math.min(100, rankPower)) / 100, color, gold, tongues,
      back: rank === 'B' ? null : mk('fx-soft', 'halo', 'behind'), floor: mk('fx-soft', 'decal', 'ground'),
      comet: null, cometFront: null, h: target.height * restScale(target) || 64,
      x: target.x, y: target.y, vx: 0, vy: 0, fall: 0, air: false, groundY: NaN, probe: 0, pulse: 0,
      acc: 0, glint: rnd(500, 1500), t: rnd(0, 10), owner: `aura:${++seq}`, dead: false,
    };
    if (S && this.comets < MAX_COMETS) {
      const o = { frame: 'rib_soft', width: 5, ms: 300, head: lighten(gold, 0.6), tail: mix(gold, color, 0.6) };
      a.comet = ctx.p.ribbon({ ...o, layer: 'behind' });
      a.cometFront = ctx.p.ribbon({ ...o, layer: 'front', alpha: 0 });
      this.comets++;
    }
    this.list.push(a);
    return () => { a.dead = true; };
  }

  private drop(a: Aura): void {
    a.back?.destroy(); a.floor.destroy();
    for (const t of a.tongues) t.img.destroy();
    if (a.rank === 'S' && (a.comet || a.cometFront)) this.comets--;
    a.comet?.end(); a.cometFront?.end();
  }

  update(dtMs: number): void {
    const { ctx } = this, dt = Math.max(1, dtMs) / 1000;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      if (a.dead || !a.target.active || !a.target.scene) { this.drop(a); this.list.splice(i, 1); continue; }
      a.t += dtMs / 1000;
      const spr = a.target, h = a.h, S = a.rank === 'S', A = a.rank === 'A';
      const feet = spr.y + (1 - spr.originY) * h - (h > 50 ? 4 : 0), cx = spr.x;
      // the body's own motion, eased; teleports do not count as speed
      const dx = spr.x - a.x, dy = spr.y - a.y, jump = Math.abs(dx) > 60 || Math.abs(dy) > 60;
      a.x = spr.x; a.y = spr.y;
      const kv = Math.min(1, dt * 10);
      a.vx += ((jump ? 0 : dx / dt) - a.vx) * kv; a.vy += ((jump ? 0 : dy / dt) - a.vy) * kv;
      if (jump) { a.comet?.cut(); a.cometFront?.cut(); a.probe = 0; }
      a.probe -= dtMs;
      if (a.probe <= 0) { a.probe = 70; a.groundY = ctx.groundAt?.(cx, feet - 6) ?? NaN; }
      const off = Number.isNaN(a.groundY) ? 0 : Math.max(0, a.groundY - feet);
      const visible = spr.visible && spr.alpha > 0.05 && !spr.anims?.currentAnim?.key.endsWith(':dead'), pw = 0.7 + a.power * 0.6;
      if (off > 8) { a.air = true; a.fall = Math.max(a.fall, a.vy); } else if (a.air) {
        a.air = false;
        if (visible && a.fall > 90 && a.rank !== 'B') {
          a.pulse = 1;
          ctx.groundRing(cx, feet + 1, a.gold, S ? 40 : 24, 340, { alpha: [S ? 0.8 : 0.45, 0], owner: a.owner });
          for (let k = 0; k < (S ? 8 : 3); k++) { const sd = k % 2 ? 1 : -1; ctx.p.emit({ frame: 'ember', atlas: 'px', x: cx + sd * rnd(2, 8), y: feet - 1, vx: sd * rnd(50, 120), vy: rnd(-50, -10), drag: 3, turb: 120, life: rnd(350, 650), tint: [lighten(a.gold, 0.6), a.gold], blend: 'add', layer: 'behind', owner: a.owner }); }
        }
        a.fall = 0;
      }
      a.pulse = Math.max(0, a.pulse - dtMs / 380);
      const breathe = 0.5 + 0.5 * Math.sin(a.t * 2.1), show = visible ? pw : 0;
      const trail = Math.max(-1, Math.min(1, a.vx / 210)), sink = Math.max(-1, Math.min(1, a.vy / 340));
      a.back?.setPosition(cx - trail * 5, feet - 23 - sink * 5).setScale(S ? 0.74 + breathe * 0.06 : 0.55, S ? 0.98 + breathe * 0.08 : 0.72).setAlpha((S ? 0.3 + breathe * 0.08 + a.pulse * 0.2 : 0.16) * show);
      const near = Math.max(0, 1 - off / 90), fs = (S ? 0.5 : A ? 0.36 : 0.28) * (1 + (1 - near) * 0.5 + a.pulse * 0.35);
      a.floor.setPosition(cx, feet + off + 1).setScale(fs, fs * 0.46).setAlpha((S ? 0.5 + breathe * 0.08 : A ? 0.32 : 0.18) * near * near * show);

      // the sheath: tongues rooted around the feet, bent back by speed and pressed flat or drawn out by jumps
      for (const t of a.tongues) {
        const fps = S ? 10 : 1.3, frames = S ? FLAME_FRAMES : VAPOR_FRAMES, f = Math.floor(a.t * fps + t.ph) % frames.length;
        if (f !== t.fr) { t.fr = f; t.img.setFrame(frames[f], false, false); }
        const wave = 0.5 + 0.5 * Math.sin(a.t * (S ? 4.2 : 1.7) + t.ph);
        const outer = Math.abs(t.u), lag = t.u * -Math.sign(trail) > 0 ? 1 : 0.7;
        const tall = (S ? 0.9 + wave * 0.34 : 0.6 + wave * 0.35) * t.tall * (1 + sink * 0.35 + Math.abs(trail) * 0.12 + a.pulse * 0.25);
        t.img.setPosition(cx + t.u * (S ? 17 : 12) - trail * 3, feet + 1 - (1 - outer) * 3)
          .setRotation(t.u * 0.1 * (1 - Math.abs(trail)) - trail * 0.72 * lag + Math.sin(a.t * 2.6 + t.ph) * 0.05)
          .setScale((S ? 0.5 : 0.62) * (1 + a.pulse * 0.2), tall)
          .setAlpha((S ? 0.62 + wave * 0.2 : (0.12 + wave * 0.24)) * show);
      }
      if (a.comet || a.cometFront) {
        // one comet circles the body: whole path behind it, near half again in front, below the shoulders
        const q = a.t * 4.4, sn = Math.sin(q), px = cx + Math.cos(q) * 17, py = feet - 13 + sn * 4.5 + Math.sin(a.t * 1.3) * 5;
        if (a.comet) { a.comet.push(px, py); a.comet.alpha = 0.9 * Math.min(1, show) * (1 - Math.abs(sink) * 0.75); }
        // (hidden while moving: a moving body would drag the strip over its own face)
        if (a.cometFront) { a.cometFront.push(px, py); a.cometFront.alpha = Math.max(0, Math.min(1, sn * 2.2 + 0.4)) * 0.9 * Math.min(1, show) * Math.max(0, 1 - (Math.abs(trail) + Math.abs(sink)) * 3); }
      }
      if (!visible) continue;

      // loose sparks stay where they were shed, so they mark the path of a runner
      a.acc += (S ? 15 : A ? 6 : 3) * pw * (1 + Math.abs(trail) * 0.9) * dtMs / 1000;
      while (a.acc >= 1) {
        a.acc -= 1;
        // the ones drawn in front keep to the flanks and below the shoulders: light never washes over the face
        const front = Math.random() < 0.35, side = Math.random() < 0.5 ? -1 : 1;
        ctx.p.emit({ frame: pick(S ? ['ember', 'p2', 'p1'] : ['p1', 'p2']), atlas: 'px', x: cx + (front ? side * rnd(9, 14) : rnd(-14, 14)), y: feet - (front ? rnd(0, 16) : rnd(0, 34)),
          vx: a.vx * rnd(0.1, 0.35), vy: rnd(-44, -16) + a.vy * 0.15, drag: 0.8, turb: S ? 90 : 45, life: rnd(800, 1400),
          alpha: [front ? 0.85 : 1, 0], fadeIn: 0.2, tint: [lighten(a.gold, 0.6), a.gold], blend: 'add', flicker: 0.3, layer: front ? 'front' : 'behind', owner: a.owner });
      }
      if (S) {
        a.glint -= dtMs;
        if (a.glint <= 0) {
          a.glint = rnd(500, 1300) / pw;
          const gx = (Math.random() < 0.5 ? -1 : 1) * rnd(12, 17), gy = -rnd(6, 34), base = this.offsetOf(a);
          ctx.p.emit({ frame: pick(['star7', 'star4']), atlas: 'px', x: gx, y: gy, life: 420, scale: [0.4, 1.1], scaleEase: 'pop', alpha: [1, 0], vrot: 2, tint: [0xffffff, 0xfff2b0], blend: 'add', layer: 'front', owner: a.owner, follow: base });
        }
      }
    }
  }

  /** Follows the feet of the body, whatever pose it is squashed into. */
  private offsetOf(a: Aura): () => { x: number; y: number } | undefined {
    const at = { x: 0, y: 0 }, spr = a.target;
    return () => { if (!spr.active) return undefined; at.x = spr.x; at.y = spr.y + (1 - spr.originY) * a.h - (a.h > 50 ? 4 : 0); return at; };
  }

  clear(): void {
    for (const a of this.list) this.drop(a);
    this.list = [];
  }
}
