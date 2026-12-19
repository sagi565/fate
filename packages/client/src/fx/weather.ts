// World-event atmosphere: weather particles, sky tint, eclipse, storm lightning, omens.
import Phaser from 'phaser';
import type { WorldEventSnap } from '@fate/shared';
import { FxCtx, pick, rnd } from './kit';
import { hexToInt, lighten, mix } from './color';
import { zigzag } from './moments';

type Weather = NonNullable<WorldEventSnap['weather']>;

interface Overlay { img: Phaser.GameObjects.Image; alpha: number; target: number; speed: number }

export class WeatherFx {
  private kind: Weather = 'none';
  private intensity = 0;
  private target = 0;
  private acc = 0;
  private time = 0;
  private nextBolt = 2000;
  private tint: Overlay;
  private dark: Overlay;
  private vignette: Overlay;
  private sun: { disk: Phaser.GameObjects.Image; corona: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image } | null = null;
  private shafts: Phaser.GameObjects.Image[] = [];
  private fog: { img: Phaser.GameObjects.Image; speed: number; y: number }[] = [];
  private omen = 0;
  private startedAt = -1e9;
  private omenColor = 0x8a5aff;

  constructor(private ctx: FxCtx) {
    const mk = (blend: number, frame = 'white'): Overlay => {
      const img = ctx.scene.make.image({ x: 0, y: 0, key: 'fx-soft', frame }, false).setScrollFactor(0).setBlendMode(blend).setAlpha(0).setVisible(false);
      ctx.p.layers.weather.add(img);
      return { img, alpha: 0, target: 0, speed: 1.2 };
    };
    this.tint = mk(Phaser.BlendModes.MULTIPLY);
    this.dark = mk(Phaser.BlendModes.MULTIPLY);
    this.vignette = mk(Phaser.BlendModes.NORMAL, 'vignette');
  }

  set(evt: WorldEventSnap | null, phase: 'omen' | 'start' | 'end'): void {
    if (!evt || phase === 'end') {
      this.target = 0;
      this.tint.target = 0; this.dark.target = 0; this.vignette.target = 0;
      this.omen = 0;
      return;
    }
    const w = evt.weather ?? 'none';
    if (w !== this.kind && this.intensity > 0.05 && phase === 'start') this.intensity = 0.05;
    if (w !== this.kind || this.intensity < 0.05) this.startedAt = this.time;
    this.kind = w;
    const tint = evt.skyTint ? hexToInt(evt.skyTint) : defaultTint(w);
    this.tint.img.setTint(tint);
    if (phase === 'omen') {
      // a hint, not the storm: faint weather, breathing vignette, a few portents
      this.target = 0.18;
      this.tint.target = 0.25;
      this.omen = 1; this.omenColor = lighten(tint, 0.1);
      this.vignette.img.setTint(mix(tint, 0x100818, 0.6));
      this.vignette.target = 0.45;
      this.portent(tint);
    } else {
      this.target = 1;
      this.omen = 0;
      this.tint.target = w === 'eclipse' ? 0.75 : w === 'storm' ? 0.65 : w === 'stars' ? 0.6 : 0.42;
      this.dark.img.setTint(w === 'eclipse' ? 0x3a2448 : w === 'storm' ? 0x5a6478 : w === 'stars' ? 0x404a80 : 0xffffff);
      this.dark.target = w === 'eclipse' ? 0.62 : w === 'storm' ? 0.45 : w === 'stars' ? 0.5 : 0;
      this.vignette.img.setTint(0x0a0612);
      this.vignette.target = w === 'eclipse' ? 0.75 : w === 'storm' ? 0.5 : 0.3;
      this.ctx.screenFlash(lighten(tint, 0.4), 0.3, 700);
    }
  }

  private portent(color: number): void {
    const v = this.ctx.viewRect();
    for (let i = 0; i < 26; i++) {
      this.ctx.p.emit({ frame: 'core', x: v.x + rnd(0, v.width), y: v.y + rnd(v.height * 0.3, v.height), vy: rnd(-30, -10), wobble: [6, 0.4], life: rnd(2200, 3600), delay: rnd(0, 1500),
        scale: [0.3, 0.05], alpha: [0.8, 0], fadeIn: 0.3, tint: lighten(color, 0.3), blend: 'add', layer: 'weather' });
    }
  }

  private cover(img: Phaser.GameObjects.Image, frameW: number, frameH: number): void {
    const r = this.ctx.screenRect();
    img.setPosition(r.cx, r.cy).setScale(r.w / frameW * 1.15, r.h / frameH * 1.15);
  }

  update(dtMs: number): void {
    const { ctx } = this, dt = dtMs / 1000;
    this.time += dtMs;
    this.intensity += (this.target - this.intensity) * (1 - Math.exp(-dt / 1.4));
    for (const [o, fw, fh] of [[this.tint, 8, 8], [this.dark, 8, 8], [this.vignette, 128, 72]] as const) {
      o.alpha += (o.target - o.alpha) * (1 - Math.exp(-dt * o.speed));
      let a = o.alpha;
      if (o === this.vignette && this.omen) a *= 0.75 + Math.sin(this.time / 600) * 0.25;
      o.img.setVisible(a > 0.004).setAlpha(a);
      if (a > 0.004) this.cover(o.img, fw, fh);
    }
    if (this.intensity < 0.01 && this.target === 0) { if (this.kind !== 'none') this.teardown(); return; }

    const v = ctx.viewRect(), I = this.intensity;
    const fill = this.time - this.startedAt < 2600;
    const topY = (pad: number) => (fill && Math.random() < 0.75 ? v.y + Math.random() * v.height : v.y - pad);
    const rate = (perSec: number) => { this.acc += perSec * I * dt; const n = Math.floor(this.acc); this.acc -= n; return n; };
    switch (this.kind) {
      case 'rain': case 'storm': {
        const storm = this.kind === 'storm';
        const n = rate(storm ? 300 : 170);
        const vx = storm ? -190 : -55, vy = storm ? 720 : 560;
        for (let i = 0; i < n; i++) {
          const life = (v.height + 40) / vy * 1000 * rnd(0.55, 1);
          ctx.p.emit({ frame: 'streak', x: v.x + rnd(-40, v.width + 120), y: v.y - 20, vx: vx * rnd(0.9, 1.1), vy: vy * rnd(0.9, 1.1), life, align: true, scale: rnd(0.24, 0.36), scaleY: rnd(0.55, 0.8),
            alpha: [rnd(0.55, 0.85), rnd(0.4, 0.65)], fadeOut: 0.05, tint: storm ? 0xc8d4f0 : 0xb0ccff, layer: 'weather' });
          if (ctx.groundAt && Math.random() < 0.35) {
            const sx = v.x + rnd(0, v.width), gy = ctx.groundAt(sx, v.y);
            if (gy !== undefined && gy < v.bottom + 4) for (let j = 0; j < 2; j++) ctx.p.emit({ frame: 'p1', atlas: 'px', x: sx, y: gy - 1, vx: rnd(-30, 30), vy: rnd(-60, -25), ay: 400, life: rnd(150, 260), delay: rnd(0, 300), tint: 0xd0e0ff, alpha: [0.8, 0.2], layer: 'weather' });
          }
        }
        if (storm) {
          this.nextBolt -= dtMs;
          if (this.nextBolt <= 0 && I > 0.6) { this.lightning(); this.nextBolt = rnd(2600, 6500); }
        }
        break;
      }
      case 'snow': {
        const n = rate(fill ? 150 : 46);
        for (let i = 0; i < n; i++) ctx.p.emit({ frame: pick(['snow', 'snowBig', 'snow', 'p2']), atlas: 'px', x: v.x + rnd(-30, v.width + 30), y: topY(8), vx: rnd(-14, 6), vy: rnd(18, 42), wobble: [rnd(4, 10), rnd(0.15, 0.45)], life: rnd(7000, 11000), scale: rnd(0.75, 1.5), alpha: [0.95, 0.75], fadeIn: 0.05, tint: 0xf4f8ff, layer: 'weather' });
        break;
      }
      case 'ash': {
        for (let i = 0, n = rate(fill ? 90 : 28); i < n; i++) ctx.p.emit({ frame: pick(['ash', 'p2', 'ash']), atlas: 'px', x: v.x + rnd(-30, v.width + 60), y: topY(8), vx: rnd(-26, -6), vy: rnd(22, 46), wobble: [6, 0.3], vrot: rnd(-2, 2), life: rnd(6000, 9000), alpha: [0.85, 0.6], tint: pick([0x8a8488, 0x6a6266, 0xa8a0a0]), layer: 'weather' });
        for (let i = 0, n = rate(9); i < n; i++) ctx.p.emit({ frame: 'ember', atlas: 'px', x: v.x + rnd(0, v.width), y: v.bottom + 6, vx: rnd(-14, 14), vy: rnd(-60, -25), wobble: [8, 0.5], life: rnd(3500, 6000), tint: [0xffd08a, 0xff4a1a], blend: 'add', flicker: 0.5, layer: 'weather' });
        break;
      }
      case 'petals': {
        for (let i = 0, n = rate(fill ? 90 : 26); i < n; i++) ctx.p.emit({ frame: pick(['petal', 'petal1']), atlas: 'px', x: v.x - 20 + rnd(-40, v.width * (fill ? 1 : 0.7)), y: topY(8), vx: rnd(30, 62), vy: rnd(22, 40), wobble: [rnd(6, 12), rnd(0.25, 0.6)], vrot: rnd(-3, 3), life: rnd(7000, 10000), scale: rnd(0.8, 1.6), fadeIn: 0.04, tint: pick([0xffb8d0, 0xff9ac0, 0xffd8e6, 0xf8a8c8]), layer: 'weather' });
        if (Math.random() < dt * 2) ctx.p.emit({ frame: 'core', x: v.x + rnd(0, v.width), y: v.y + rnd(0, v.height), vy: -8, wobble: [5, 0.3], life: 3000, scale: [0.25, 0.05], alpha: [0.6, 0], fadeIn: 0.3, tint: 0xfff0c0, blend: 'add', layer: 'weather' });
        this.ensureShafts(0xfff0c8, 0.16 * I, 4);
        break;
      }
      case 'eclipse': {
        this.ensureSun(I);
        this.ensureShafts(0xffc890, 0.22 * I, 5);
        for (let i = 0, n = rate(8); i < n; i++) ctx.p.emit({ frame: 'core', x: v.x + rnd(0, v.width), y: v.y + rnd(v.height * 0.2, v.height), vy: rnd(-14, -4), wobble: [6, 0.3], life: rnd(2500, 4000), scale: [0.3, 0.05], alpha: [0.7, 0], fadeIn: 0.3, tint: pick([0xb07aff, 0xff9a6a]), blend: 'add', layer: 'weather' });
        break;
      }
      case 'steam': {
        this.ensureFog(I);
        for (let i = 0, n = rate(7); i < n; i++) ctx.p.emit({ frame: pick(['smoke0', 'smoke1', 'smoke2']), x: v.x + rnd(0, v.width), y: v.bottom + 10, vx: rnd(-8, 8), vy: rnd(-34, -16), life: rnd(4000, 6500), scale: [0.6, 1.8], alpha: [0.32, 0], fadeIn: 0.3, rot: rnd(0, 6), vrot: rnd(-0.3, 0.3), tint: 0xf0f4ff, layer: 'weather' });
        break;
      }
      case 'stars': {
        for (let i = 0, n = rate(14); i < n; i++) ctx.p.emit({ frame: pick(['star4', 'p1', 'p2', 'p2']), atlas: 'px', x: v.x + rnd(0, v.width), y: v.y + rnd(0, v.height * 0.55), life: rnd(1500, 3200), alpha: [1, 0.4], fadeIn: 0.4, flicker: 0.5, tint: pick([0xffffff, 0xc8d8ff, 0xfff0c0]), blend: 'add', layer: 'weather' });
        if (Math.random() < dt * 1.6 * I) this.shootingStar();
        break;
      }
      default: break;
    }
    if (this.kind !== 'eclipse') this.hideSun();
    if (this.kind !== 'eclipse' && this.kind !== 'petals') this.ensureShafts(0, 0, 0);
    if (this.kind !== 'steam') this.ensureFog(0);
    this.updateDecor(dt);
  }

  private lightning(): void {
    const { ctx } = this, v = ctx.viewRect();
    const x = v.x + rnd(v.width * 0.1, v.width * 0.9);
    const gy = ctx.groundAt?.(x, v.y) ?? v.bottom - rnd(20, 60);
    zigzag(ctx, x + rnd(-40, 40), v.y - 10, x, gy, 0xd8e4ff, 12, 200, 2, 'weather');
    zigzag(ctx, x + rnd(-20, 20), v.y + v.height * 0.2, x + rnd(-80, 80), v.y + v.height * rnd(0.4, 0.6), 0xd8e4ff, 6, 160, 1, 'weather');
    ctx.p.emit({ frame: 'glow', x, y: gy, life: 300, scale: [1, 2.6], alpha: [0.8, 0], tint: 0xc8d8ff, blend: 'add', layer: 'weather' });
    ctx.screenFlash(0xe8f0ff, 0.5, 140);
    ctx.scene.time.delayedCall(170, () => ctx.screenFlash(0xe8f0ff, 0.3, 220));
    ctx.scene.time.delayedCall(rnd(250, 700), () => { ctx.sfx('boom', x, 0.6); ctx.shake(2.5, 400); });
  }

  private shootingStar(): void {
    const { ctx } = this, v = ctx.viewRect();
    const x = v.x + rnd(v.width * 0.2, v.width * 1.1), y = v.y + rnd(0, v.height * 0.3);
    const a = Math.PI * rnd(0.72, 0.84), sp = rnd(320, 480);
    ctx.p.emit({ frame: 'streak', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, align: true, life: 900, scale: [0.9, 0.5], scaleY: 0.6, alpha: [1, 0], fadeIn: 0.1, tint: 0xfff6d8, blend: 'add', layer: 'weather' });
    for (let i = 0; i < 6; i++) ctx.p.emit({ frame: 'p1', atlas: 'px', x: x + Math.cos(a) * sp * i * 0.1, y: y + Math.sin(a) * sp * i * 0.1, vy: 10, life: 600, delay: i * 100, alpha: [1, 0], tint: 0xfff0c0, blend: 'add', layer: 'weather' });
  }

  private ensureSun(I: number): void {
    const { ctx } = this;
    if (!this.sun) {
      const mk = (frame: string, blend: number) => { const i = ctx.scene.make.image({ x: 0, y: 0, key: 'fx-soft', frame }, false).setScrollFactor(0).setBlendMode(blend); ctx.p.layers.weather.add(i); return i; };
      this.sun = { halo: mk('halo', Phaser.BlendModes.ADD), corona: mk('ring', Phaser.BlendModes.ADD), disk: mk('disk', Phaser.BlendModes.NORMAL) };
    }
    const sr = ctx.screenRect(), cx = sr.x + sr.w * 0.72, cy = sr.y + sr.h * 0.2, t = this.time / 1000;
    const r = 22;
    this.sun.halo.setPosition(cx, cy).setScale(r / 64 * 7 * (1 + Math.sin(t * 0.8) * 0.04)).setTint(0xff9a5a).setAlpha(0.55 * I);
    this.sun.corona.setPosition(cx, cy).setScale(r / 32 * 1.42 * (1 + Math.sin(t * 2.3) * 0.02)).setTint(0xfff0d0).setAlpha(0.95 * I);
    this.sun.disk.setPosition(cx, cy).setScale(r / 32).setTint(0x08040c).setAlpha(I);
  }

  private hideSun(): void { if (this.sun) { this.sun.disk.destroy(); this.sun.corona.destroy(); this.sun.halo.destroy(); this.sun = null; } }

  private ensureShafts(color: number, alpha: number, n: number): void {
    const { ctx } = this;
    while (this.shafts.length < n) {
      const i = ctx.scene.make.image({ x: 0, y: 0, key: 'fx-soft', frame: 'shaft' }, false).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD).setOrigin(0.5, 0);
      ctx.p.layers.weather.add(i); this.shafts.push(i);
    }
    while (this.shafts.length > n) this.shafts.pop()!.destroy();
    const sr = ctx.screenRect(), t = this.time / 1000;
    this.shafts.forEach((s, i) => {
      const k = i / Math.max(1, n - 1);
      s.setPosition(sr.x + sr.w * (0.18 + k * 0.7) + Math.sin(t * 0.2 + i) * 14, sr.y - sr.h * 0.1).setRotation(-0.38 + Math.sin(t * 0.15 + i * 2) * 0.03)
        .setScale(0.9 + (i % 3) * 0.5, (sr.h * 1.4) / 192).setTint(color).setAlpha(alpha * (0.6 + 0.4 * Math.sin(t * 0.7 + i * 1.7)));
    });
  }

  private ensureFog(I: number): void {
    const { ctx } = this, sr = ctx.screenRect();
    if (I <= 0.001) { for (const f of this.fog) f.img.destroy(); this.fog = []; return; }
    while (this.fog.length < 6) {
      const img = ctx.scene.make.image({ x: sr.x + rnd(0, sr.w), y: 0, key: 'fx-soft', frame: 'fog' }, false).setScrollFactor(0).setTint(0xf4f6ff);
      ctx.p.layers.weather.add(img);
      this.fog.push({ img, speed: rnd(6, 16) * (Math.random() < 0.5 ? -1 : 1), y: rnd(0.45, 0.95) });
    }
    for (const f of this.fog) f.img.setAlpha(0.5 * I).setScale(sr.w / 160 * 1.1, 1.8);
  }

  private updateDecor(dt: number): void {
    const sr = this.ctx.screenRect();
    for (const f of this.fog) {
      f.img.x += f.speed * dt;
      const w = f.img.displayWidth;
      if (f.img.x > sr.x + sr.w + w / 2) f.img.x = sr.x - w / 2;
      if (f.img.x < sr.x - w / 2) f.img.x = sr.x + sr.w + w / 2;
      f.img.y = sr.y + sr.h * f.y;
    }
  }

  private teardown(): void {
    this.kind = 'none';
    this.hideSun(); this.ensureShafts(0, 0, 0); this.ensureFog(0);
  }

  clear(): void {
    this.teardown();
    this.target = this.intensity = 0;
    for (const o of [this.tint, this.dark, this.vignette]) { o.alpha = o.target = 0; o.img.setVisible(false); }
  }
}

function defaultTint(w: Weather): number {
  switch (w) {
    case 'rain': return 0xb8c8e0;
    case 'storm': return 0x8a98b8;
    case 'snow': return 0xe0ecff;
    case 'ash': return 0xd8a088;
    case 'petals': return 0xffe0ec;
    case 'eclipse': return 0x9a70c8;
    case 'steam': return 0xe8f0f4;
    case 'stars': return 0x8a98e0;
    default: return 0xffffff;
  }
}
