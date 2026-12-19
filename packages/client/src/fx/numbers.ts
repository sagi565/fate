// Pixel damage numbers: pop with squash, arc upward, stack per target, crit/heal/element styles.
import Phaser from 'phaser';
import type { StatusId } from '@fate/shared';
import { PX, glyphAdvance } from './textures';
import { GLYPHS } from './font';
import { darken, elementStyle, lighten, mix } from './color';
import type { Layer } from './types-internal';

export interface NumberSpec {
  x: number; y: number; targetId: string;
  text: string;
  kind: 'normal' | 'crit' | 'heal' | 'hurt' | 'miss' | 'label' | 'banner';
  element?: string;
  status?: StatusId;
  big?: boolean;
  color?: number;
}

interface Pop {
  c: Phaser.GameObjects.Container;
  glyphs: Phaser.GameObjects.Image[];
  age: number; life: number;
  x: number; y: number; vx: number; vy: number; gy: number;
  kind: NumberSpec['kind'];
  targetId: string; born: number;
  baseScale: number;
  big: boolean;
  hold: boolean;
  tagged: boolean;
}

const STATUS_COLOR: Record<StatusId, number> = {
  burn: 0xff7a2a, chill: 0x9ae8ff, freeze: 0x7ad0ff, shock: 0xffe23a, poison: 0x8ae040, bleed: 0xff3a4a, stun: 0xffd060,
  slow: 0x9ab0ff, blind: 0xa0a0b0, confuse: 0xff8ae0, root: 0x6ad84a, knockup: 0xffffff, silence: 0xc0a0ff, weaken: 0xb08aff, slip: 0xffe04a,
};

export class DamageNumbers {
  private live: Pop[] = [];
  private glyphPool: Phaser.GameObjects.Image[] = [];
  private containerPool: Phaser.GameObjects.Container[] = [];
  private clock = 0;

  constructor(private scene: Phaser.Scene, private layer: Layer) {}

  spawn(spec: NumberSpec): void { this.make(spec); }

  private make(spec: NumberSpec): Pop {
    const now = this.clock;
    // stacking: numbers for the same target within a short window climb on top of each other
    // each new number for the same target sits on top of the still-rising ones
    const recent = this.live.filter((p) => p.targetId === spec.targetId && now - p.born < 700 && p.kind !== 'label' && p.kind !== 'banner');
    let baseY = spec.y;
    let under: Pop | null = null;
    if (recent.length && recent.length < 8) {
      for (const p of recent) { const y = p.y - (p.big ? 23 : 15) * p.baseScale - (spec.status ? 9 : 0); if (y < baseY) { baseY = y; under = p; } }
    }
    const set: 's' | 'n' | 'c' = spec.kind === 'crit' || spec.kind === 'banner' ? 'c' : spec.kind === 'label' ? 's' : 'n';
    const c = this.containerPool.pop() ?? this.scene.make.container({}, false);
    c.setVisible(true).setActive(true).setAlpha(1).setScale(1);
    this.layer.add(c);

    const chars = spec.text.toUpperCase().split('').filter((ch) => GLYPHS[ch]);
    const glyphs: Phaser.GameObjects.Image[] = [];
    let width = 0;
    for (const ch of chars) width += glyphAdvance(set, ch);
    let x = -width / 2;
    const [top, bottom] = this.colors(spec);
    chars.forEach((ch, i) => {
      const g = this.glyphPool.pop() ?? this.scene.make.image({ key: PX, frame: `${set}:0` }, false);
      g.setTexture(PX, `${set}:${ch}`).setOrigin(0, 1).setVisible(true).setAlpha(1);
      // a slight per-glyph baseline wave makes long numbers feel hand-set
      g.setPosition(Math.round(x), spec.kind === 'crit' ? Math.round(Math.sin(i * 1.7) * 1) : 0);
      g.setTint(top, top, bottom, bottom);
      x += glyphAdvance(set, ch);
      c.add(g);
      glyphs.push(g);
    });

    const isLabel = spec.kind === 'label' || spec.kind === 'banner';
    const life = spec.kind === 'banner' ? 1800 : spec.kind === 'crit' ? 1250 : spec.kind === 'heal' ? 1150 : isLabel ? 1000 : 950;
    const pop: Pop = {
      c, glyphs, age: 0, life,
      x: spec.x + (isLabel ? 0 : (Math.random() - 0.5) * 10), y: baseY,
      vx: isLabel ? 0 : (Math.random() - 0.5) * 24, vy: spec.kind === 'heal' ? -52 : isLabel ? -26 : -130, gy: spec.kind === 'heal' ? 30 : isLabel ? 0 : 215,
      kind: spec.kind, targetId: spec.targetId, born: now, baseScale: spec.big ? 1.25 : 1, big: set === 'c', hold: true, tagged: !!spec.status && !isLabel,
    };
    // a stacked number rides along with the one beneath it so the column rises as one
    if (under) { pop.vy = under.vy; pop.gy = under.gy; pop.vx = under.vx; pop.x = under.x + (Math.random() - 0.5) * 4; pop.age = 0; pop.hold = false; }
    this.live.push(pop);
    this.place(pop);

    if (spec.status && !isLabel) {
      // the status tag hangs under its number and travels with it
      const tag = this.make({ x: pop.x, y: pop.y + 9, targetId: `${spec.targetId}:label`, text: spec.status, kind: 'label', color: STATUS_COLOR[spec.status] });
      tag.vx = pop.vx; tag.vy = pop.vy; tag.gy = pop.gy; tag.x = pop.x; tag.life = pop.life; tag.hold = pop.hold;
    }
    return pop;
  }

  private colors(spec: NumberSpec): [number, number] {
    switch (spec.kind) {
      case 'crit': {
        // crits are always hot (gold -> ember) with a hint of the element in the base
        const el = elementStyle(spec.element);
        const base = !spec.element || spec.element === 'none' ? 0xff4a2a : mix(0xff5a24, el.main, 0.3);
        return [0xfff6a8, base];
      }
      case 'heal': return [0xc8ffb0, 0x3ad86a];
      case 'hurt': return [0xffb0c0, 0xe0304a];
      case 'miss': return [0xe8e8f0, 0x9a9ab0];
      case 'label': { const c = spec.color ?? 0xffffff; return [lighten(c, 0.35), c]; }
      case 'banner': { const c = spec.color ?? 0xffd86a; return [lighten(c, 0.7), darken(c, 0.12)]; }
      default: {
        const el = elementStyle(spec.element);
        return [lighten(el.number, 0.45), darken(el.number, 0.05)];
      }
    }
  }

  private place(p: Pop): void {
    const t = p.age / p.life;
    const ms = p.age;
    // pop: scale overshoot with squash (wide & short on impact, then tall, then settle)
    let sx = 1, sy = 1;
    const big = p.kind === 'crit' || p.kind === 'banner';
    const popMs = big ? 140 : 110;
    if (ms < popMs) {
      const k = ms / popMs;
      const s = (big ? 1.7 : 1.55) - (big ? 0.7 : 0.55) * k;
      sx = s * (1.18 - 0.18 * k); sy = s * (0.82 + 0.18 * k);
    } else if (ms < popMs + 110) {
      const k = (ms - popMs) / 110;
      sx = 1 + Math.sin(k * Math.PI) * -0.06; sy = 1 + Math.sin(k * Math.PI) * 0.08;
    }
    let jx = 0, jy = 0;
    if (p.kind === 'crit' && ms < 260) { jx = (Math.random() - 0.5) * 2; jy = (Math.random() - 0.5) * 2; }
    const a = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
    p.c.setPosition(Math.round(p.x + jx), Math.round(p.y + jy)).setScale(sx * p.baseScale, sy * p.baseScale).setAlpha(a);
  }

  update(dtMs: number): void {
    this.clock += dtMs;
    const dt = dtMs / 1000;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.age += dtMs;
      if (p.age >= p.life) { this.release(i); continue; }
      // hold still during the pop so the number "lands", then drift
      if (!p.hold || p.age > 70) {
        p.vy += p.gy * dt; p.vy = Math.min(p.vy, 10);
        p.vx *= Math.exp(-3 * dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      this.place(p);
    }
  }

  private release(i: number): void {
    const p = this.live[i];
    this.live[i] = this.live[this.live.length - 1];
    this.live.pop();
    for (const g of p.glyphs) { p.c.remove(g); g.setVisible(false); this.glyphPool.push(g); }
    p.c.setVisible(false).setActive(false);
    this.containerPool.push(p.c);
  }

  clear(): void { while (this.live.length) this.release(this.live.length - 1); }
}
