// ============================================================================
// Footstep / jump / landing dust. Tiny pooled pixel puffs, drawn by core so
// movement always feels grounded even before the FX team's particles exist.
// ============================================================================
import Phaser from 'phaser';
import { snap } from '../display';

interface Puff { r: Phaser.GameObjects.Rectangle; x: number; y: number; vx: number; vy: number; life: number; max: number; size: number }

const POOL = 64;

export class Dust {
  private puffs: Puff[] = [];
  private free: Phaser.GameObjects.Rectangle[] = [];
  private stepT = 0;
  color = 0xe8e0d0;

  constructor(private scene: Phaser.Scene) {
    for (let i = 0; i < POOL; i++) this.free.push(scene.add.rectangle(0, 0, 2, 2, 0xffffff).setVisible(false).setDepth(235));
  }

  private emit(x: number, y: number, vx: number, vy: number, life: number, size: number): void {
    const r = this.free.pop();
    if (!r) return;
    r.setVisible(true).setFillStyle(this.color, 0.7).setPosition(x, y).setSize(size, size).setDisplaySize(size, size);
    this.puffs.push({ r, x, y, vx, vy, life, max: life, size });
  }

  land(x: number, y: number, heavy = 1): void {
    const n = Math.round(4 + 3 * heavy);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      this.emit(x + side * (2 + Math.random() * 5), y - 1, side * (25 + Math.random() * 45) * heavy, -(8 + Math.random() * 20), 260 + Math.random() * 160, Math.random() < 0.4 ? 3 : 2);
    }
  }

  jump(x: number, y: number): void {
    for (let i = 0; i < 3; i++) this.emit(x + (i - 1) * 4, y - 1, (i - 1) * 20, -10 - Math.random() * 10, 220, 2);
  }

  /** Call every frame for the running local player. */
  run(x: number, y: number, vx: number, grounded: boolean, dtMs: number): void {
    if (!grounded || Math.abs(vx) < 60) { this.stepT = 0; return; }
    this.stepT -= dtMs;
    if (this.stepT > 0) return;
    this.stepT = 150 + Math.random() * 60;
    const dir = Math.sign(vx);
    this.emit(x - dir * 6, y - 1, -dir * (10 + Math.random() * 20), -(6 + Math.random() * 10), 240 + Math.random() * 120, 2);
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!;
      p.life -= dtMs;
      if (p.life <= 0) {
        p.r.setVisible(false);
        this.free.push(p.r);
        this.puffs.splice(i, 1);
        continue;
      }
      p.vx *= Math.exp(-5 * dt);
      p.vy = p.vy * Math.exp(-3 * dt) - 6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r.setPosition(snap(p.x), snap(p.y));
      const k = p.life / p.max;
      p.r.setAlpha(0.7 * k);
    }
  }

  destroy(): void {
    for (const p of this.puffs) p.r.destroy();
    for (const r of this.free) r.destroy();
    this.puffs = []; this.free = [];
  }
}
