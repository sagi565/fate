// ============================================================================
// Contact shadow: lies on the ground under an actor. As the body rises it
// shrinks, fades and its edge softens, so height reads at a glance.
// ============================================================================
import Phaser from 'phaser';
import { snap } from '../display';

const KEY = 'core-shadow';
const W = 96, H = 32;
/** Edge softness steps, sharp contact → wide penumbra. */
const STEPS = 5;
const FADE_HEIGHT = 190;

export class GroundShadow {
  readonly image: Phaser.GameObjects.Image;
  private base = 0.2;
  private step = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    shadowTexture(scene);
    this.image = scene.add.image(0, 0, KEY, 0).setDepth(depth);
  }

  setWidth(w: number): void { this.base = w / (W * 0.72); }

  /** `height` above the surface at `groundY`; `spread` follows the body's squash. */
  place(x: number, groundY: number, height: number, spread: number, alpha: number): void {
    const k = Math.min(1, Math.max(0, height) / FADE_HEIGHT);
    const ease = Math.sqrt(k);
    const step = Math.min(STEPS - 1, Math.round(ease * (STEPS - 1)));
    if (step !== this.step) { this.step = step; this.image.setFrame(step); }
    const s = this.base * spread * (1 - 0.5 * ease);
    this.image.setPosition(snap(x), Math.round(groundY) - 0.5).setScale(s, s * 0.85).setAlpha((0.4 - 0.27 * ease) * alpha);
  }

  destroy(): void { this.image.destroy(); }
}

function shadowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(KEY)) return;
  const t = scene.textures.createCanvas(KEY, W * STEPS, H);
  const ctx = t?.getContext();
  if (!t || !ctx) return;
  for (let i = 0; i < STEPS; i++) {
    const core = 0.62 - (i / (STEPS - 1)) * 0.6;
    ctx.save();
    ctx.translate(W * (i + 0.5), H / 2);
    ctx.scale(1, H / W);
    const g = ctx.createRadialGradient(0, 0, (W / 2) * core * 0.6, 0, 0, W / 2 - 1);
    g.addColorStop(0, 'rgba(12,8,20,1)');
    g.addColorStop(0.45, 'rgba(12,8,20,0.55)');
    g.addColorStop(1, 'rgba(12,8,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-W / 2, -W / 2, W, W);
    ctx.restore();
    t.add(i, 0, i * W, 0, W, H);
  }
  t.refresh();
}
