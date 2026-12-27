// Plays the spells the AI invented on screen. SpellRun (shared) says where every piece is at
// every moment, the same run the server uses to deal the blows; here it only gets its pictures.
import Phaser from 'phaser';
import { SpellRun, spellById, type S2C, type Spell, type SpellComp, type SpellFoe, type SpellPiece } from '@fate/shared';
import type { FxCtx } from './kit';
import type { LayerName } from './particles';
import { ART_BOX, paintArt, paintHalo } from './spellArt';

type SkillMsg = Extract<S2C, { t: 'skillFx' }>;
interface Shown { img: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image | null; layer: LayerName; seen: number; spark: number; ghost: number; bucket: number }
interface Run { run: SpellRun; spell: Spell; at: number; caster: string; shown: Map<number, Shown>; frame: number; facing: 1 | -1 }

const DOT = 'spell:dot';
const MAX_RUNS = 24;

export class SpellFx {
  private runs: Run[] = [];
  private pool: Record<string, Phaser.GameObjects.Image[]> = {};
  /** Foes in sight, for pieces that stop on the first one they touch. */
  foes: () => readonly SpellFoe[] = () => [];

  constructor(private readonly ctx: FxCtx) {
    const t = ctx.scene.textures;
    if (!t.exists(DOT)) {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const g = c.getContext('2d')!, q = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      q.addColorStop(0, '#ffffff'); q.addColorStop(0.35, 'rgba(255,255,255,0.95)'); q.addColorStop(0.55, 'rgba(255,255,255,0.35)'); q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q; g.fillRect(0, 0, 32, 32);
      t.addCanvas(DOT, c);
    }
  }

  /** True when the spell is known and now plays. */
  play(msg: SkillMsg, comp: SpellComp): boolean {
    const spell = spellById(comp.spell), { ctx } = this;
    if (!spell || !msg.spell) return false;
    const ref = ctx.resolve(msg.casterId), facing = msg.facing >= 0 ? 1 : -1;
    const x = ref?.x ?? msg.x, y = ref ? ctx.feetY(ref.y) : msg.y, id = msg.spell.targetId;
    const me = { x, y };
    const run = new SpellRun(spell, msg.spell.seed, x, y, facing, { x: msg.spell.aimX, y: msg.spell.aimY }, {
      caster: () => { const r = ctx.resolve(msg.casterId); if (r) { me.x = r.x; me.y = ctx.feetY(r.y); } return me; },
      target: () => { const r = id ? ctx.resolve(id) : undefined; return r ? { x: r.x, y: ctx.bodyY(r.y, r.height) } : undefined; },
      foes: () => {
        const list = this.foes(), r = id && !list.some((f) => f.id === id) ? ctx.resolve(id) : undefined;
        return r ? [...list, { id: id!, x: r.x, y: ctx.feetY(r.y), w: 24, h: r.height ?? 40 }] : list;
      },
    }, comp.size);
    if (this.runs.length >= MAX_RUNS) this.drop(this.runs.shift()!);
    this.runs.push({ run, spell, at: 0, caster: msg.casterId, shown: new Map(), frame: 0, facing });
    return true;
  }

  update(dtMs: number): void {
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const r = this.runs[i]!;
      try {
        r.at += dtMs / 1000; r.frame++;
        r.run.step(r.at);
        for (const c of r.run.live) this.draw(r, c, dtMs);
        for (const [key, s] of r.shown) if (s.seen !== r.frame) { this.free(s); r.shown.delete(key); }
        this.moveBody(r);
        if (r.run.done && r.at > 1) { this.drop(r); this.runs.splice(i, 1); }
      } catch (err) { // one attack that cannot be shown must never take the others, or the screen, with it
        console.warn('[spell] taken off the screen', r.spell.id, err);
        this.runs.splice(i, 1);
        try { this.drop(r); } catch { /* its pictures are gone already */ }
      }
    }
  }

  /** The caster's own body leaps, spins or fades as the spell says. The world has already placed it for this frame. */
  private moveBody(r: Run): void {
    const spr = this.ctx.resolve(r.caster)?.sprite;
    if (!spr?.active) return;
    const b = r.run.body(r.at), a = (-b.rot * Math.PI) / 180 * r.facing;
    if (b.lift) spr.y -= b.lift;
    if (a) { spr.x -= Math.sin(a) * 22; spr.y -= (1 - Math.cos(a)) * 22; spr.rotation += a; }
    if (b.alpha < 1) spr.setAlpha(b.alpha); else if (r.at < 1 && spr.alpha < 1 && spr.alpha > 0) spr.setAlpha(1);
  }

  private texture(spell: Spell, art: string, bucket: number, shine: number, halo: boolean): string {
    const key = `spell:${spell.id}:${art}:${bucket}:${halo ? 'h' : Math.round(shine * 4)}`, t = this.ctx.scene.textures;
    if (!t.exists(key)) {
      const a = spell.art.find((x) => x.id === art)!;
      // the contour stays about one and a half pixels of the world, whatever the size of the thing
      t.addCanvas(key, halo ? paintHalo(a, Math.min(128, bucket)) : paintArt(a, bucket, shine, Math.min(5, (150 * 2.2) / bucket)));
      this.remember(key);
    }
    return key;
  }
  /** Drawings of spells not seen for long make room for new ones. */
  private keys: string[] = [];
  private remember(key: string): void {
    this.keys.push(key);
    if (this.keys.length < 260) return;
    const used = new Set(this.runs.flatMap((r) => [...r.shown.values()].flatMap((s) => [s.img.texture.key, s.halo?.texture.key])));
    for (const k of this.keys.splice(0, 80)) { if (used.has(k) || k === key) this.keys.push(k); else { for (const l of Object.values(this.pool)) for (const im of l) if (im.texture.key === k) im.setTexture(DOT); this.ctx.scene.textures.remove(k); } }
  }

  private draw(r: Run, c: SpellRun['live'][number], dtMs: number): void {
    const { ctx } = this, p = c.piece, hero = p.art[0] === 'hero';
    let s = r.shown.get(c.key);
    const layer: LayerName = p.behind ? 'behind' : 'front';
    if (!s) {
      s = { img: this.take(layer), halo: p.glow > 0.05 && !hero ? this.take(layer) : null, layer, seen: 0, spark: Math.random(), ghost: 0, bucket: 0 };
      r.shown.set(c.key, s);
      if (p.shake > 0 && c.i === 0) ctx.shake(p.shake * 7, 180 + p.shake * 220);
    }
    s.seen = r.frame;
    const big = Math.max(c.w, c.h), bucket = Math.max(s.bucket, big > 150 ? 512 : big > 64 ? 256 : big > 26 ? 128 : 64);
    if (hero) {
      const spr = ctx.resolve(r.caster)?.sprite;
      if (spr) s.img.setTexture(spr.texture.key, spr.frame.name).setOrigin(spr.originX, spr.originY).setFlipX(spr.flipX);
      const k = c.h / 44, a = c.rot;
      // it stands on its feet like the real one; turning happens around the middle
      s.img.setPosition(c.x - Math.sin(a) * c.h * 0.5, c.y + Math.cos(a) * c.h * 0.5).setRotation(a).setScale(Math.max(0.01, (c.w / 44) * 1), k).setAlpha(c.alpha).setVisible(big > 1);
    } else {
      const art = p.art.length > 1 ? p.art[Math.floor(c.age * 9 + c.i) % p.art.length]! : p.art[0]!;
      s.bucket = bucket;
      const key = this.texture(r.spell, art, bucket, p.glow, false);
      if (s.img.texture.key !== key) s.img.setTexture(key);
      const sx = (c.w / 100) * (ART_BOX / bucket), sy = (c.h / 100) * (ART_BOX / bucket);
      s.img.setOrigin(0.5).setFlipX(r.facing < 0).setPosition(c.x, c.y).setRotation(c.rot).setScale(sx, sy).setAlpha(c.alpha).setVisible(big > 1);
      if (s.halo) {
        const hk = this.texture(r.spell, art, bucket, 0, true), hb = Math.min(128, bucket);
        if (s.halo.texture.key !== hk) s.halo.setTexture(hk);
        s.halo.setOrigin(0.5).setFlipX(r.facing < 0).setBlendMode(Phaser.BlendModes.ADD).setPosition(c.x, c.y).setRotation(c.rot)
          .setScale((c.w / 100) * (ART_BOX / hb) * 1.06, (c.h / 100) * (ART_BOX / hb) * 1.06).setAlpha(c.alpha * p.glow * (0.8 + 0.2 * Math.sin(c.age * 30 + c.i))).setVisible(big > 1);
      }
    }
    if (dtMs > 0) this.dress(r, c, s, p, dtMs);
  }

  /** What it leaves behind: fading copies of itself, and sparks. */
  private dress(r: Run, c: SpellRun['live'][number], s: Shown, p: SpellPiece, dtMs: number): void {
    const { ctx } = this;
    if (p.trail > 0 && c.alpha > 0.1) {
      s.ghost += dtMs;
      if (s.ghost >= 24 && Math.hypot(c.x - c.lx, c.y - c.ly) + Math.abs(c.rot) * 0 > 0.4) {
        s.ghost = 0;
        const im = s.img;
        ctx.p.emit({ atlas: im.texture.key, frame: im.frame.name, x: im.x, y: im.y, originY: im.originY, flipX: im.flipX, rot: im.rotation, life: 90 + p.trail * 260, scale: [im.scaleX, im.scaleX * 0.75], scaleY: im.scaleY / (im.scaleX || 1), alpha: [c.alpha * 0.42, 0], fadeOut: 0.9, blend: p.glow > 0.4 ? 'add' : 'normal', layer: 'behind', owner: r.caster });
      }
    }
    const k = p.sparks;
    if (!k) return;
    s.spark += (k.rate * dtMs) / 1000;
    for (let n = Math.min(4, Math.floor(s.spark)); n > 0; n--) {
      const a = Math.random() * Math.PI * 2, v = k.speed * (0.4 + Math.random() * 0.6), u = Math.random() - 0.5, w = Math.random() - 0.5, cos = Math.cos(c.rot), sin = Math.sin(c.rot);
      ctx.p.emit({ atlas: DOT, frame: '__BASE', x: c.x + u * c.w * 0.8 * cos - w * c.h * 0.8 * sin, y: c.y + u * c.w * 0.8 * sin + w * c.h * 0.8 * cos, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: -k.rise, drag: 1.5,
        life: k.life * 1000 * (0.6 + Math.random() * 0.6), scale: [(k.size * (0.7 + Math.random() * 0.6)) / 11, 0], tint: Phaser.Display.Color.HexStringToColor(k.color).color, blend: p.glow > 0.2 ? 'add' : 'normal', owner: r.caster });
    }
    s.spark %= 1;
  }

  private take(layer: LayerName): Phaser.GameObjects.Image {
    const im = this.pool[layer]?.pop();
    if (im) return im.setActive(true).setBlendMode(Phaser.BlendModes.NORMAL).clearTint();
    const n = this.ctx.scene.make.image({ x: 0, y: 0, key: DOT }, false).setVisible(false);
    this.ctx.p.layers[layer].add(n);
    return n;
  }
  private free(s: Shown): void { for (const im of [s.img, s.halo]) if (im) { im.setVisible(false).setActive(false); (this.pool[s.layer] ??= []).push(im); } }
  private drop(r: Run): void { for (const s of r.shown.values()) this.free(s); r.shown.clear(); const spr = this.ctx.resolve(r.caster)?.sprite; if (spr?.active && r.at < 1) spr.setAlpha(1); }
  clear(): void { for (const r of this.runs) this.drop(r); this.runs = []; }
}
