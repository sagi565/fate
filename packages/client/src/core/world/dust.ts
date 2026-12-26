// ============================================================================
// Ground contact: footstep, skid, takeoff and landing dust, plus the short
// afterimages of a dash. Pooled soft puffs, drawn by core so movement always
// feels grounded even before the FX team's particles exist.
// ============================================================================
import Phaser from 'phaser';
import { snap } from '../display';

interface Puff { r: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; life: number; max: number; from: number; to: number; spin: number; alpha: number }
interface Ghost { r: Phaser.GameObjects.Image; life: number; sx: number; sy: number }

const POOL = 90;
const GHOSTS = 28;
const GHOST_MS = 190;
const PUFF_KEY = 'core-puff';
const PUFF_PX = 48;
const PUFF_FRAMES = 3;

export class Dust {
  private puffs: Puff[] = [];
  private free: Puff[] = [];
  private ghosts: Ghost[] = [];
  private freeGhosts: Ghost[] = [];
  color = 0xe8e0d0;

  constructor(scene: Phaser.Scene) {
    puffTexture(scene);
    for (let i = 0; i < POOL; i++) {
      const r = scene.add.image(0, 0, PUFF_KEY, i % PUFF_FRAMES).setVisible(false).setDepth(235);
      this.free.push({ r, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, from: 0, to: 0, spin: 0, alpha: 0 });
    }
    for (let i = 0; i < GHOSTS; i++) this.freeGhosts.push({ r: scene.add.image(0, 0, PUFF_KEY, 0).setVisible(false), life: 0, sx: 1, sy: 1 });
  }

  /** `size` is the final diameter in world px. */
  private emit(x: number, y: number, vx: number, vy: number, life: number, size: number, alpha: number): void {
    const p = this.free.pop();
    if (!p) return;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = p.max = life; p.alpha = alpha;
    p.from = (size * 0.4) / PUFF_PX; p.to = size / PUFF_PX;
    p.spin = (Math.random() - 0.5) * 2.4;
    p.r.setVisible(true).setTint(this.color).setPosition(x, y).setScale(p.from).setAlpha(alpha).setRotation(Math.random() * 6.28);
    this.puffs.push(p);
  }

  /** Touchdown at `fallSpeed` px/s: a hop raises a wisp, a long drop rolls a ring of dust outward. */
  land(x: number, y: number, fallSpeed: number, width = 1): void {
    const k = Math.min(1, Math.max(0, (fallSpeed - 150) / 650));
    const n = Math.round(3 + 9 * k);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const far = (i + 1) / n;
      this.emit(x + side * (3 + Math.random() * 4) * width, y - 2, side * (30 + 130 * k * far + Math.random() * 25) * width, -(2 + Math.random() * 12 * (1.3 - far) * (1 + 0.5 * k)),
        260 + 260 * k + Math.random() * 120, (7 + 9 * k) * (0.8 + Math.random() * 0.5), 0.5 + 0.3 * k);
    }
  }

  jump(x: number, y: number, vx: number): void {
    for (let i = 0; i < 4; i++) this.emit(x + (i - 1.5) * 4, y - 2, (i - 1.5) * 26 - vx * 0.2, -4 - Math.random() * 8, 260 + Math.random() * 80, 7 + Math.random() * 3, 0.55);
  }

  /** One footfall; `vx` sets how much is kicked up behind the heel. */
  step(x: number, y: number, vx: number): void {
    const dir = Math.sign(vx);
    const k = Math.min(1.6, Math.abs(vx) / 140);
    const n = k > 1.15 ? 2 : 1;
    for (let i = 0; i < n; i++) this.emit(x - dir * (5 + i * 4), y - 1.5, -dir * (8 + Math.random() * 18) * k, -(5 + Math.random() * 9) * k, 260 + Math.random() * 140, (5 + Math.random() * 3) * (0.7 + 0.3 * k), 0.5);
  }

  /** Heels dug in: dust thrown ahead, along the old direction of travel. */
  skid(x: number, y: number, dir: number): void {
    for (let i = 0; i < 5; i++) this.emit(x + dir * (4 + i * 2.5), y - 2, dir * (35 + i * 16 + Math.random() * 15), -(4 + Math.random() * 14), 260 + i * 35, 6 + Math.random() * 4, 0.6);
  }

  /** A fading copy of a body, left behind at dash speed. */
  ghost(body: Phaser.GameObjects.Sprite, x: number, y: number, tint: number): void {
    const g = this.freeGhosts.pop();
    if (!g) return;
    g.life = GHOST_MS; g.sx = body.scaleX; g.sy = body.scaleY;
    g.r.setTexture(body.texture.key, body.frame.name).setOrigin(body.originX, body.originY).setDepth(body.depth - 2)
      .setPosition(x, y).setScale(g.sx, g.sy).setRotation(body.rotation).setFlipX(body.flipX).setTint(tint).setAlpha(0.45).setVisible(true);
    this.ghosts.push(g);
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    const dragX = Math.exp(-4.5 * dt), dragY = Math.exp(-3 * dt);
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!;
      p.life -= dtMs;
      if (p.life <= 0) {
        p.r.setVisible(false);
        this.free.push(p);
        this.puffs[i] = this.puffs[this.puffs.length - 1]!;
        this.puffs.pop();
        continue;
      }
      p.vx *= dragX;
      p.vy = p.vy * dragY - 6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = p.life / p.max;
      const grown = 1 - k * k;
      p.r.setPosition(snap(p.x), snap(p.y)).setScale(p.from + (p.to - p.from) * grown).setAlpha(p.alpha * Math.min(1, k * 1.5));
      p.r.rotation += p.spin * dt;
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i]!;
      g.life -= dtMs;
      if (g.life <= 0) {
        // Back to our own texture: a ghost must not hold on to a character sheet.
        g.r.setVisible(false).setTexture(PUFF_KEY, 0);
        this.freeGhosts.push(g);
        this.ghosts[i] = this.ghosts[this.ghosts.length - 1]!;
        this.ghosts.pop();
        continue;
      }
      g.r.setAlpha(0.45 * (g.life / GHOST_MS));
    }
  }

  /** Drop everything in flight (map change: character sheets may go away). */
  clear(): void {
    for (const p of this.puffs) { p.r.setVisible(false); this.free.push(p); }
    for (const g of this.ghosts) { g.r.setVisible(false).setTexture(PUFF_KEY, 0); this.freeGhosts.push(g); }
    this.puffs.length = 0; this.ghosts.length = 0;
  }

  destroy(): void {
    this.clear();
    for (const p of this.free) p.r.destroy();
    for (const g of this.freeGhosts) g.r.destroy();
    this.free = []; this.freeGhosts = [];
  }
}

/** Soft billowing cloudlets with a lit top, white so they take any ground colour. */
function puffTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(PUFF_KEY)) return;
  const t = scene.textures.createCanvas(PUFF_KEY, PUFF_PX * PUFF_FRAMES, PUFF_PX);
  const ctx = t?.getContext();
  if (!t || !ctx) return;
  const blobs = [[0, 0, 13], [-9, 3, 9], [9, 2, 10], [-4, -8, 9], [6, -7, 8], [1, 8, 9]] as const;
  for (let f = 0; f < PUFF_FRAMES; f++) {
    const cx = PUFF_PX * (f + 0.5), cy = PUFF_PX / 2;
    const cos = Math.cos(f * 2.1), sin = Math.sin(f * 2.1);
    for (const [bx, by, br] of blobs) {
      const x = cx + bx * cos - by * sin, y = cy + bx * sin + by * cos, r = br * (1 + 0.12 * Math.sin(f * 5 + bx));
      const g = ctx.createRadialGradient(x, y - r * 0.25, r * 0.15, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.75)');
      g.addColorStop(0.6, 'rgba(238,238,238,0.5)');
      g.addColorStop(1, 'rgba(225,225,225,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    t.add(f, 0, f * PUFF_PX, 0, PUFF_PX, PUFF_PX);
  }
  t.refresh();
}
