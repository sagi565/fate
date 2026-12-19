// Game feel: hit-stop (time freeze), decaying camera shake.
import type Phaser from 'phaser';

export class Feel {
  private stopUntil = 0;
  private shakePx = 0;
  private shakeEnd = 0;
  private shakeStart = 0;
  /** Scale applied to FX time; 1 normally, ~0 while frozen. */
  timeScale = 1;

  constructor(private scene: Phaser.Scene, private enabledShake: () => boolean) {}

  hitStop(ms: number): void {
    const now = performance.now();
    this.stopUntil = Math.max(this.stopUntil, now + Math.min(ms, 260));
    this.apply(0.04);
  }

  get frozen(): boolean { return performance.now() < this.stopUntil; }

  /** intensity in screen pixels (spec: 1-2 normal, 4 crit, 8 ultimate). */
  shake(intensity: number, ms: number): void {
    if (!this.enabledShake()) return;
    const now = performance.now();
    const remaining = this.currentShake(now);
    if (intensity < remaining) return;
    this.shakePx = intensity; this.shakeStart = now; this.shakeEnd = now + ms;
  }

  private currentShake(now: number): number {
    if (now >= this.shakeEnd) return 0;
    const t = (now - this.shakeStart) / Math.max(1, this.shakeEnd - this.shakeStart);
    return this.shakePx * (1 - t) * (1 - t);
  }

  private apply(scale: number): void {
    this.timeScale = scale;
    this.scene.tweens.timeScale = scale;
    this.scene.anims.globalTimeScale = scale;
    this.scene.time.timeScale = scale;
  }

  update(): void {
    const now = performance.now();
    if (this.timeScale !== 1 && now >= this.stopUntil) this.apply(1);
    // Built-in camera shake (applied after camera follow, so it never fights the owner's camera),
    // re-driven every frame with a quadratic decay so hits "thump" rather than buzz.
    const cam = this.scene.cameras.main;
    const amp = this.currentShake(now);
    const fx = cam.shakeEffect;
    if (amp > 0.08) {
      const ix = amp / (cam.width * (cam.zoom || 1)), iy = amp / (cam.height * (cam.zoom || 1));
      if (!fx.isRunning) cam.shake(Math.max(16, this.shakeEnd - now), ix, true);
      fx.intensity.set(ix, iy);
    } else if (fx.isRunning && now >= this.shakeEnd) {
      fx.reset();
    }
  }

  reset(): void {
    this.shakeEnd = 0;
    this.scene.cameras.main.shakeEffect.reset();
    if (this.timeScale !== 1) this.apply(1);
  }
}
