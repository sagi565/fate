// ============================================================================
// Title backdrop: what the canvas shows behind the DOM title / create / reveal
// screens (and when the server is down). A slow dusk sky with twinkling stars,
// layered mountain silhouettes and golden motes drifting upward — "the world
// waiting for a name". Screen-fixed (scrollFactor 0, 640×360 view coords).
// ============================================================================
import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '@fate/shared';
import { pinToScreen } from './camera';

interface Mote { o: Phaser.GameObjects.Rectangle; x: number; y: number; vy: number; phase: number; amp: number }
interface Star { o: Phaser.GameObjects.Rectangle; base: number; speed: number; phase: number }

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Backdrop {
  private root: Phaser.GameObjects.Container;
  private layers: { g: Phaser.GameObjects.Graphics; speed: number; width: number }[] = [];
  private motes: Mote[] = [];
  private stars: Star[] = [];
  private t = 0;
  private alpha = 0;
  private target = 1;

  constructor(scene: Phaser.Scene) {
    const r = rng(1337);
    // Drawn above the world: it also veils a freshly built map until the player is in-game (reveal ceremony).
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(5000);

    const sky = scene.add.graphics();
    const bands = [0x0b0a1e, 0x131232, 0x1d1a44, 0x2b2152, 0x45285a, 0x6a3358, 0x9a4a52, 0xd0745a];
    const bandH = Math.ceil(VIEW_H / bands.length);
    // Banded (dithered-looking) gradient: reads as pixel art rather than a smooth airbrush.
    bands.forEach((c, i) => {
      sky.fillStyle(c, 1).fillRect(0, i * bandH, VIEW_W, bandH + 1);
      const next = bands[i + 1];
      if (next !== undefined) for (let x = (i % 2) * 2; x < VIEW_W; x += 4) sky.fillStyle(next, 1).fillRect(x, (i + 1) * bandH - 1, 2, 1);
    });
    this.root.add(sky);

    for (let i = 0; i < 70; i++) {
      const size = r() < 0.12 ? 2 : 1;
      const o = scene.add.rectangle(Math.floor(r() * VIEW_W), Math.floor(r() * VIEW_H * 0.55), size, size, 0xfff6e0).setOrigin(0, 0);
      const base = 0.25 + r() * 0.6;
      this.stars.push({ o, base, speed: 0.5 + r() * 2, phase: r() * 10 });
      this.root.add(o);
    }

    // Moon with a soft halo.
    const moon = scene.add.graphics();
    moon.fillStyle(0xffe8c0, 0.06).fillCircle(486, 78, 34);
    moon.fillStyle(0xffe8c0, 0.1).fillCircle(486, 78, 22);
    moon.fillStyle(0xfff2d8, 1).fillCircle(486, 78, 12);
    moon.fillStyle(0xe8d4b0, 1).fillCircle(482, 75, 3).fillCircle(490, 82, 2);
    this.root.add(moon);

    const ridge = (color: number, base: number, rough: number, step: number, speed: number, seed: number) => {
      const rr = rng(seed);
      // Sum of sines whose periods divide the view width: smooth peaks, seamless wrap.
      const waves = [1, 2, 3, 5, 8, 13].map((k, i) => ({ k, amp: rough / (i * 0.8 + 1), phase: rr() * Math.PI * 2 }));
      const heights: number[] = [];
      for (let x = 0; x < VIEW_W; x += step) {
        let h = base;
        for (const w of waves) h -= w.amp * Math.sin((x / VIEW_W) * Math.PI * 2 * w.k + w.phase);
        heights.push(Math.round(h));
      }
      const g = scene.add.graphics();
      g.fillStyle(color, 1);
      for (const off of [0, VIEW_W]) heights.forEach((y, i) => g.fillRect(off + i * step, y, step, VIEW_H - y));
      this.layers.push({ g, speed, width: VIEW_W * 2 });
      this.root.add(g);
    };
    ridge(0x2a1c46, 230, 26, 4, 4, 7);
    ridge(0x1e1536, 262, 22, 3, 9, 11);
    ridge(0x140f26, 296, 14, 2, 18, 23);
    ridge(0x0b0818, 326, 8, 2, 30, 29);

    for (let i = 0; i < 26; i++) {
      const o = scene.add.rectangle(0, 0, 1, 1, i % 3 ? 0xffd84a : 0xfff2b0).setOrigin(0, 0);
      this.motes.push({ o, x: r() * VIEW_W, y: VIEW_H * (0.4 + r() * 0.7), vy: 6 + r() * 14, phase: r() * 10, amp: 4 + r() * 10 });
      this.root.add(o);
    }
    this.root.setAlpha(0);
  }

  show(on: boolean): void { this.target = on ? 1 : 0; }

  /** Keep the 640×360 layout glued to the screen at the current zoom. */
  pin(cam: Phaser.Cameras.Scene2D.Camera): void { pinToScreen(cam, this.root); }

  update(dtMs: number): void {
    this.alpha += (this.target - this.alpha) * (1 - Math.exp(-dtMs / 350));
    this.root.setAlpha(this.alpha).setVisible(this.alpha > 0.01);
    if (this.alpha <= 0.01) return;
    this.t += dtMs / 1000;
    const t = this.t;
    for (const l of this.layers) {
      // Draw-once ridge scrolled with wrap: the graphic is 2 views wide.
      const x = -((t * l.speed) % (l.width / 2));
      l.g.setX(Math.round(x));
    }
    for (const s of this.stars) s.o.setAlpha(s.base * (0.55 + 0.45 * Math.sin(t * s.speed + s.phase)));
    for (const m of this.motes) {
      m.y -= m.vy * (dtMs / 1000);
      if (m.y < VIEW_H * 0.25) { m.y = VIEW_H + 4; m.x = Math.random() * VIEW_W; }
      const x = m.x + Math.sin(t * 0.8 + m.phase) * m.amp;
      m.o.setPosition(Math.round(x), Math.round(m.y));
      const fade = Math.min(1, (m.y - VIEW_H * 0.25) / 60);
      m.o.setAlpha(fade * (0.5 + 0.5 * Math.sin(t * 3 + m.phase)));
    }
  }

  destroy(): void { this.root.destroy(true); }
}
