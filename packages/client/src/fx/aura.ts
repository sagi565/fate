// Rank auras: S = golden flowing aura with real light, A = subtle glow, B = a faint shimmer.
import Phaser from 'phaser';
import type { Rank } from '@fate/shared';
import { FxCtx, pick, rnd } from './kit';
import { hexToInt, lighten, mix } from './color';

interface Aura {
  target: Phaser.GameObjects.Sprite;
  rank: Rank; power: number; color: number; gold: number;
  back: Phaser.GameObjects.Image | null;   // big soft light behind the body
  floor: Phaser.GameObjects.Image | null;  // pool of light at the feet
  acc: number; glint: number; t: number; owner: string; dead: boolean;
}

let seq = 0;

export class AuraFx {
  private list: Aura[] = [];
  constructor(private ctx: FxCtx) {}

  add(target: Phaser.GameObjects.Sprite, rank: Rank, rankPower: number, colorHex: string): () => void {
    if (rank !== 'S' && rank !== 'A' && rank !== 'B') return () => {};
    const { ctx } = this;
    const color = hexToInt(colorHex, 0xffd84a);
    const gold = rank === 'S' ? mix(0xffd25a, color, 0.22) : rank === 'A' ? mix(0xf0a030, color, 0.4) : mix(0x9a6be0, color, 0.5);
    const mk = (frame: string, layer: 'behind' | 'ground') => {
      const i = ctx.scene.make.image({ x: target.x, y: target.y, key: 'fx-soft', frame }, false).setBlendMode(Phaser.BlendModes.ADD).setTint(gold).setAlpha(0);
      ctx.p.layers[layer].add(i);
      return i;
    };
    const a: Aura = {
      target, rank, power: Math.max(0, Math.min(100, rankPower)) / 100, color, gold,
      back: rank === 'B' ? null : mk('halo', 'behind'), floor: mk('decal', 'ground'),
      acc: 0, glint: rnd(500, 1500), t: rnd(0, 10), owner: `aura:${++seq}`, dead: false,
    };
    this.list.push(a);
    return () => { a.dead = true; };
  }

  update(dtMs: number): void {
    const { ctx } = this;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      if (a.dead || !a.target.active || !a.target.scene) {
        a.back?.destroy(); a.floor?.destroy();
        this.list.splice(i, 1);
        continue;
      }
      a.t += dtMs / 1000;
      const spr = a.target;
      const h = spr.displayHeight || 64;
      const feet = spr.y + (1 - spr.originY) * h - (h > 50 ? 4 : 0);
      const cx = spr.x, cy = feet - 22;
      const visible = spr.visible && spr.alpha > 0.05;
      const S = a.rank === 'S', A = a.rank === 'A';
      const breathe = 0.5 + 0.5 * Math.sin(a.t * 2.1);
      const pw = 0.7 + a.power * 0.6;
      if (a.back) a.back.setPosition(cx, cy - 2).setScale(S ? 0.9 + breathe * 0.08 : 0.6, S ? 1.15 + breathe * 0.1 : 0.75).setAlpha(visible ? (S ? 0.42 + breathe * 0.12 : 0.18) * pw : 0);
      a.floor?.setPosition(cx, feet + 1).setScale(S ? 0.52 + breathe * 0.04 : A ? 0.36 : 0.28, (S ? 0.52 : A ? 0.36 : 0.28) * 0.5).setAlpha(visible ? (S ? 0.55 : A ? 0.32 : 0.18) * pw : 0);
      if (!visible) continue;

      const follow = () => (spr.active ? { x: spr.x - cx, y: 0 } : undefined);
      const perSec = (S ? 30 : A ? 8 : 3) * pw;
      a.acc += perSec * dtMs / 1000;
      while (a.acc >= 1) {
        a.acc -= 1;
        if (S && Math.random() < 0.45) {
          // flowing flame-like aura tongues licking upward around the silhouette
          const side = Math.random() < 0.5 ? -1 : 1;
          ctx.p.emit({ frame: 'glow', x: cx + side * rnd(4, 11), y: feet - rnd(0, 10), vy: rnd(-60, -38), vx: -side * rnd(2, 8), wobble: [2, 1.4], life: rnd(650, 950),
            scale: [rnd(0.22, 0.32), 0.04], scaleY: 2.2, alpha: [0.5, 0], fadeIn: 0.15, tint: [lighten(a.gold, 0.15), a.gold], blend: 'add', layer: 'behind', owner: a.owner, follow });
        } else {
          // motes rise around the silhouette; the ones drawn in front keep to the flanks and below
          // the shoulders so additive light never washes over the face
          const front = Math.random() < 0.4;
          const side = Math.random() < 0.5 ? -1 : 1;
          ctx.p.emit({ frame: pick(S ? ['ember', 'p2', 'p1'] : ['p1', 'p2']), atlas: 'px', x: cx + (front ? side * rnd(9, 14) : rnd(-13, 13)), y: feet - (front ? rnd(0, 18) : rnd(0, 34)), vy: rnd(-34, -14), wobble: [3, rnd(0.5, 1.2)], life: rnd(900, 1500),
            alpha: [front ? 0.85 : 1, 0], fadeIn: 0.2, tint: [lighten(a.gold, 0.6), a.gold], blend: 'add', flicker: 0.3, layer: front ? 'front' : 'behind', owner: a.owner, follow });
        }
      }
      if (S) {
        a.glint -= dtMs;
        if (a.glint <= 0) {
          a.glint = rnd(500, 1300) / pw;
          const side = Math.random() < 0.5 ? -1 : 1;
          ctx.p.emit({ frame: pick(['star7', 'star4']), atlas: 'px', x: cx + side * rnd(11, 16), y: feet - rnd(6, 40), life: 420, scale: [0.4, 1.1], scaleEase: 'pop', alpha: [1, 0], vrot: 2, tint: [0xffffff, 0xfff2b0], blend: 'add', layer: 'front', owner: a.owner, follow });
        }
      }
    }
  }

  clear(): void {
    for (const a of this.list) { a.back?.destroy(); a.floor?.destroy(); }
    this.list = [];
  }
}
