// Lightweight ambient particles that live inside the camera view.
import type Phaser from 'phaser';
import { makeCanvas, ctx2d } from '../core/raster';
import { rng, Rng } from '../core/rng';

interface Spec { tex: string; n: number; vx: [number, number]; vy: [number, number]; sway: number; add: boolean; blink: boolean; spin: boolean; alpha: [number, number] }

const SPECS: Record<string, Spec> = {
  pollen: { tex: 'dot_y', n: 26, vx: [-4, 6], vy: [-6, -1], sway: 8, add: true, blink: true, spin: false, alpha: [0.4, 0.8] },
  leaves: { tex: 'leaf', n: 18, vx: [6, 20], vy: [10, 22], sway: 14, add: false, blink: false, spin: true, alpha: [0.8, 1] },
  dust: { tex: 'dot_w', n: 20, vx: [-3, 3], vy: [-2, 2], sway: 4, add: false, blink: false, spin: false, alpha: [0.2, 0.4] },
  sand: { tex: 'streak', n: 34, vx: [60, 110], vy: [-4, 6], sway: 3, add: false, blink: false, spin: false, alpha: [0.3, 0.6] },
  snow: { tex: 'flake', n: 60, vx: [-6, 4], vy: [14, 30], sway: 10, add: false, blink: false, spin: false, alpha: [0.6, 1] },
  embers: { tex: 'ember', n: 36, vx: [-6, 10], vy: [-40, -16], sway: 12, add: true, blink: true, spin: false, alpha: [0.5, 1] },
  motes: { tex: 'mote', n: 22, vx: [-3, 3], vy: [-8, -2], sway: 10, add: true, blink: true, spin: false, alpha: [0.3, 0.8] },
  feathers: { tex: 'feather', n: 10, vx: [-8, 8], vy: [6, 14], sway: 18, add: false, blink: false, spin: true, alpha: [0.7, 1] },
  wisps: { tex: 'wisp', n: 24, vx: [-4, 4], vy: [-14, -4], sway: 14, add: true, blink: true, spin: false, alpha: [0.3, 0.8] },
  petals: { tex: 'petal', n: 22, vx: [10, 24], vy: [8, 18], sway: 12, add: false, blink: false, spin: true, alpha: [0.8, 1] },
  fireflies: { tex: 'firefly', n: 22, vx: [-6, 6], vy: [-5, 5], sway: 16, add: true, blink: true, spin: false, alpha: [0.2, 1] },
};

export function ambientTextures(scene: Phaser.Scene) {
  const mk = (key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
    const k = `fate_amb_${key}`;
    if (scene.textures.exists(k)) return;
    const c = makeCanvas(w, h); draw(ctx2d(c)); scene.textures.addCanvas(k, c);
  };
  const px = (x: CanvasRenderingContext2D, c: string, pts: [number, number][]) => { x.fillStyle = c; for (const [a, b] of pts) x.fillRect(a, b, 1, 1); };
  mk('dot_y', 2, 2, (x) => { x.fillStyle = '#fff4a0'; x.fillRect(0, 0, 2, 2); });
  mk('dot_w', 1, 1, (x) => { x.fillStyle = '#e8e0d0'; x.fillRect(0, 0, 1, 1); });
  mk('streak', 5, 1, (x) => { x.fillStyle = '#f0d8a0'; x.fillRect(0, 0, 5, 1); });
  mk('flake', 3, 3, (x) => { px(x, '#ffffff', [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]); });
  mk('leaf', 4, 3, (x) => { px(x, '#7ac050', [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1]]); px(x, '#4a8a3a', [[1, 2], [2, 2]]); });
  mk('petal', 3, 2, (x) => { px(x, '#ffb0c8', [[0, 0], [1, 0], [1, 1], [2, 1]]); px(x, '#ff88a8', [[0, 1]]); });
  mk('feather', 5, 2, (x) => { px(x, '#ffffff', [[0, 0], [1, 0], [2, 0], [3, 1], [4, 1]]); px(x, '#c8d8f0', [[1, 1], [2, 1]]); });
  const glow = (key: string, color: string, r: number) => mk(key, r * 2, r * 2, (x) => {
    const g = x.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2);
  });
  glow('ember', '#ff8a30', 3);
  glow('mote', '#a0e8ff', 3);
  glow('wisp', '#c080ff', 4);
  glow('firefly', '#d8ff60', 3);
}

interface Part { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; ph: number; a: number }

export class AmbientSystem {
  private parts: Part[] = [];
  private spec: Spec;
  private R: Rng;
  private init = false;
  constructor(private scene: Phaser.Scene, kind: string, seed: number) {
    this.spec = SPECS[kind] ?? SPECS.dust;
    this.R = rng(seed + 99);
    for (let i = 0; i < this.spec.n; i++) {
      const img = scene.add.image(0, 0, `fate_amb_${this.spec.tex}`).setDepth(950);
      if (this.spec.add) img.setBlendMode(1);
      this.parts.push({ img, x: 0, y: 0, vx: this.R.range(...this.spec.vx), vy: this.R.range(...this.spec.vy), ph: this.R() * 10, a: this.R.range(...this.spec.alpha) });
    }
  }
  setVisible(v: boolean) { for (const p of this.parts) p.img.setVisible(v); }
  update(vx: number, vy: number, vw: number, vh: number, dt: number, time: number) {
    const s = dt / 1000;
    for (const p of this.parts) {
      if (!this.init) { p.x = vx + this.R() * vw; p.y = vy + this.R() * vh; }
      p.x += (p.vx + Math.sin(time * 0.001 + p.ph) * this.spec.sway * 0.3) * s;
      p.y += p.vy * s;
      // wrap within the view (with margin) so particles never pop in the middle
      const m = 12;
      if (p.x < vx - m) p.x += vw + m * 2; else if (p.x > vx + vw + m) p.x -= vw + m * 2;
      if (p.y < vy - m) p.y += vh + m * 2; else if (p.y > vy + vh + m) p.y -= vh + m * 2;
      p.img.setPosition(Math.round(p.x), Math.round(p.y));
      let a = p.a;
      if (this.spec.blink) a *= 0.55 + 0.45 * Math.sin(time * 0.003 + p.ph * 2);
      p.img.setAlpha(a);
      if (this.spec.spin) p.img.setRotation(Math.sin(time * 0.002 + p.ph) * 1.2);
    }
    this.init = true;
  }
  destroy() { for (const p of this.parts) p.img.destroy(); this.parts = []; }
}
