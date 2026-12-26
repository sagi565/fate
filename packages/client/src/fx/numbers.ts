// Damage numbers: premium MMO-style pop. Each glyph is two aligned sprites from the fx-num atlas,
// a deep-coloured rounded outline under a glossy gradient face, so every style keeps rich colour.
// Numbers pop with a springy overshoot, arc upward, stack per target, and crits get a hot glow.
import Phaser from 'phaser';
import type { StatusId } from '@fate/shared';
import { NUM, NUMBER_CHARS, SOFT, glyphAdvance } from './textures';
import { darken, elementStyle, lighten, mix, saturate } from './color';
import type { Layer } from './types-internal';

export interface NumberSpec {
  x: number; y: number; targetId: string;
  text: string;
  kind: 'normal' | 'crit' | 'heal' | 'hurt' | 'miss' | 'label' | 'banner';
  element?: string;
  status?: StatusId;
  big?: boolean;
  color?: number;
  /** Side the blow was going (-1 / 1): the number is knocked that way. */
  push?: number;
}

interface Pop {
  c: Phaser.GameObjects.Container;
  imgs: Phaser.GameObjects.Image[];
  glow: Phaser.GameObjects.Image | null;
  width: number;
  age: number; life: number;
  x: number; y: number; vx: number; vy: number; gy: number;
  kind: NumberSpec['kind'];
  targetId: string; born: number;
  baseScale: number;
  big: boolean;
  hold: boolean;
  tagged: boolean;
  /** Extra upward offset from newer numbers pushing the column (eased into `liftShown`). */
  lift: number; liftShown: number;
}

interface Palette { top: number; bottom: number; edge: number; glow?: number }

const STATUS_COLOR: Record<StatusId, number> = {
  burn: 0xff7a2a, chill: 0x9ae8ff, freeze: 0x7ad0ff, shock: 0xffe23a, poison: 0x8ae040, bleed: 0xff3a4a, stun: 0xffd060,
  slow: 0x9ab0ff, blind: 0xa0a0b0, confuse: 0xff8ae0, root: 0x6ad84a, knockup: 0xffffff, silence: 0xc0a0ff, weaken: 0xb08aff, slip: 0xffe04a,
};

const CHARSET = new Set(NUMBER_CHARS);
const INK = 0x1a0c22;
/** Deep, saturated outline colour for a face colour: reads as "coloured ink", never as grey. */
const deep = (c: number, k = 0.7): number => mix(darken(saturate(c, 0.25), k), INK, 0.35);
const smooth = (k: number): number => k * k * (3 - 2 * k);
/** Most numbers that may climb on top of each other for one target before a new column starts. */
const MAX_STACK = 5;

export class DamageNumbers {
  private live: Pop[] = [];
  private imgPool: Phaser.GameObjects.Image[] = [];
  private glowPool: Phaser.GameObjects.Image[] = [];
  private containerPool: Phaser.GameObjects.Container[] = [];
  private clock = 0;

  constructor(private scene: Phaser.Scene, private layer: Layer, private banners: Layer = layer) {}

  spawn(spec: NumberSpec): void { this.make(spec); }

  private img(): Phaser.GameObjects.Image {
    return this.imgPool.pop() ?? this.scene.make.image({ key: NUM, frame: 'n:0' }, false);
  }

  private make(spec: NumberSpec): Pop {
    const now = this.clock;
    const isLabel = spec.kind === 'label' || spec.kind === 'banner';
    const set: 's' | 'n' | 'c' = spec.kind === 'crit' || spec.kind === 'banner' ? 'c' : spec.kind === 'label' ? 's' : 'n';

    // stacking (MapleStory-style): a new number lands at the bottom of the target's column and
    // pushes the still-rising ones up one line; the column is capped so rapid multi-hits stay tidy
    let baseY = spec.y;
    let under: Pop | null = null;
    if (!isLabel) {
      const col = this.live.filter((p) => p.targetId === spec.targetId && now - p.born < 700 && p.kind !== 'label' && p.kind !== 'banner');
      if (col.length) {
        for (const p of col) if (!under || p.y > under.y) under = p;
        baseY = under!.y;
        const lineH = (set === 'c' ? 25 : 17) * (spec.big ? 1.25 : 1) + (spec.status ? 8 : 0);
        const tagId = `${spec.targetId}:label`;
        for (const p of this.live) if (p.targetId === spec.targetId || p.targetId === tagId) p.lift += lineH;
        // oldest numbers beyond the cap bow out quickly
        col.sort((a, b) => b.born - a.born);
        for (let i = MAX_STACK - 1; i < col.length; i++) col[i].life = Math.min(col[i].life, col[i].age + 160);
      }
    }

    const c = this.containerPool.pop() ?? this.scene.make.container({}, false);
    c.setVisible(true).setActive(true).setAlpha(1).setScale(1).setRotation(0);
    (spec.kind === 'banner' ? this.banners : this.layer).add(c); // skill names stay above an ultimate's dimmed screen

    const chars = spec.text.toUpperCase().split('').filter((ch) => CHARSET.has(ch));
    let width = 0;
    for (const ch of chars) width += glyphAdvance(set, ch);
    const pal = this.palette(spec);

    // crit / banner: a hot soft glow behind the digits
    let glow: Phaser.GameObjects.Image | null = null;
    if (pal.glow !== undefined) {
      glow = this.glowPool.pop() ?? this.scene.make.image({ key: SOFT, frame: 'glow' }, false);
      glow.setTexture(SOFT, 'glow').setOrigin(0.5).setBlendMode(Phaser.BlendModes.ADD).setTint(pal.glow).setVisible(true).setAlpha(0.8);
      c.add(glow);
    }

    // edges first (all of them), then faces, so neighbouring outlines never cut into a digit
    const imgs: Phaser.GameObjects.Image[] = [];
    const lay = (edge: boolean) => {
      let x = -width / 2;
      chars.forEach((ch, i) => {
        const g = this.img();
        g.setTexture(NUM, edge ? `${set}:${ch}:e` : `${set}:${ch}`).setOrigin(0, 1).setVisible(true).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
        // a slight per-glyph baseline wave makes crits feel hand-set
        g.setPosition(x, spec.kind === 'crit' ? Math.sin(i * 1.7) * 1.1 : 0);
        if (edge) g.setTint(pal.edge); else g.setTint(pal.top, pal.top, pal.bottom, pal.bottom);
        x += glyphAdvance(set, ch);
        c.add(g);
        imgs.push(g);
      });
    };
    lay(true); lay(false);
    // glyph frames carry their outline padding on the left: centre the ink, not the frame
    const fr = imgs[0]?.frame;
    if (fr) { const padL = (fr.width - glyphAdvance(set, chars[0])) * 0.5; for (const g of imgs) g.x -= padL; }
    const h0 = imgs[0]?.frame.height ?? 20;
    if (glow) glow.setPosition(0, -h0 * 0.48).setScale((width + 26) / 64 * 1.1, h0 * 1.6 / 64);

    const life = spec.kind === 'banner' ? 1800 : spec.kind === 'crit' ? 1250 : spec.kind === 'heal' ? 1150 : isLabel ? 1000 : 950;
    const pop: Pop = {
      c, imgs, glow, width, age: 0, life,
      x: spec.x + (isLabel ? 0 : (Math.random() - 0.5) * 10), y: baseY,
      vx: isLabel ? 0 : (Math.random() - 0.5) * 24 + (spec.push ?? 0) * (spec.kind === 'crit' ? 34 : 20), vy: spec.kind === 'heal' ? -52 : isLabel ? -26 : -130, gy: spec.kind === 'heal' ? 30 : isLabel ? 0 : 215,
      kind: spec.kind, targetId: spec.targetId, born: now, baseScale: spec.big ? 1.25 : 1, big: set === 'c', hold: true, tagged: !!spec.status && !isLabel, lift: 0, liftShown: 0,
    };
    if (!under && !isLabel) {
      // neighbouring targets (a pack of mobs, a boss and its adds) would overprint each other's
      // numbers: slide a fresh column sideways until it sits clear of other columns at this height
      const h = set === 'c' ? 24 : 16;
      for (let tries = 0; tries < 3; tries++) {
        const hit = this.live.find((q) => q !== pop && q.targetId !== spec.targetId && !q.targetId.endsWith(':label') && q.kind !== 'banner'
          && Math.abs((q.y - q.liftShown) - pop.y) < h && Math.abs(q.x - pop.x) < (q.width + width) / 2);
        if (!hit) break;
        const dir = pop.x >= hit.x ? 1 : -1;
        pop.x = hit.x + dir * ((hit.width + width) / 2 + 1);
      }
    }
    // a stacked number rides along with the one beneath it so the column rises as one
    if (under) { pop.vy = under.vy; pop.gy = under.gy; pop.vx = under.vx; pop.x = under.x + (Math.random() - 0.5) * 4; pop.hold = false; }
    this.live.push(pop);
    this.place(pop);

    if (spec.status && !isLabel) {
      // the status tag hangs under its number and travels with it
      const tag = this.make({ x: pop.x, y: pop.y + 9, targetId: `${spec.targetId}:label`, text: spec.status, kind: 'label', color: STATUS_COLOR[spec.status] });
      tag.vx = pop.vx; tag.vy = pop.vy; tag.gy = pop.gy; tag.x = pop.x; tag.life = pop.life; tag.hold = pop.hold;
    }
    return pop;
  }

  private palette(spec: NumberSpec): Palette {
    switch (spec.kind) {
      case 'crit': {
        // crits are always hot (pale gold -> ember) with a hint of the element in the base
        const el = elementStyle(spec.element);
        const base = !spec.element || spec.element === 'none' ? 0xff3c12 : mix(0xff3c12, el.main, 0.3);
        return { top: 0xfff4a8, bottom: base, edge: mix(0x4a0a06, darken(base, 0.75), 0.3), glow: mix(0xff8a2a, base, 0.4) };
      }
      case 'heal': return { top: 0xeaffd8, bottom: 0x3ad86a, edge: 0x0c3a1c };
      case 'hurt': return { top: 0xffdce2, bottom: 0xff3656, edge: 0x4a0618 };
      case 'miss': return { top: 0xf6f6ff, bottom: 0xb4b6cc, edge: 0x262434 };
      case 'label': { const c = spec.color ?? 0xffffff; return { top: lighten(c, 0.5), bottom: c, edge: deep(c, 0.72) }; }
      case 'banner': { const c = spec.color ?? 0xffd86a; return { top: lighten(c, 0.75), bottom: darken(c, 0.05), edge: deep(c, 0.75), glow: c }; }
      default: {
        const n = elementStyle(spec.element).number;
        return { top: lighten(n, 0.65), bottom: darken(saturate(n, 0.22), 0.04), edge: deep(n) };
      }
    }
  }

  private place(p: Pop): void {
    const t = p.age / p.life;
    const ms = p.age;
    // pop: springy overshoot with squash (wide & short on impact, then a touch tall, then settle)
    let sx = 1, sy = 1;
    const big = p.kind === 'crit' || p.kind === 'banner';
    const popMs = big ? 150 : 115;
    if (ms < popMs) {
      const k = smooth(ms / popMs);
      const s = (big ? 1.75 : 1.5) - (big ? 0.75 : 0.5) * k;
      sx = s * (1.14 - 0.14 * k); sy = s * (0.86 + 0.14 * k);
    } else if (ms < popMs + 140) {
      const k = (ms - popMs) / 140;
      const w = Math.sin(k * Math.PI) * (1 - k * 0.5);
      sx = 1 - w * 0.05; sy = 1 + w * 0.07;
    }
    let jx = 0, jy = 0;
    if (p.kind === 'crit' && ms < 240) { const a = 1 - ms / 240; jx = (Math.random() - 0.5) * 2.2 * a; jy = (Math.random() - 0.5) * 2.2 * a; }
    // fade + a gentle shrink as the number drifts away
    const fadeK = t < 0.7 ? 0 : (t - 0.7) / 0.3;
    const a = 1 - smooth(fadeK);
    const shrink = 1 - fadeK * 0.12;
    p.c.setPosition(p.x + jx, p.y - p.liftShown + jy).setScale(sx * p.baseScale * shrink, sy * p.baseScale * shrink).setAlpha(a);
    if (p.glow) {
      // glow flares on impact, then breathes down
      const g = ms < 120 ? 0.35 + 0.65 * (ms / 120) : Math.max(0.3, 1 - (ms - 120) / 700);
      p.glow.setAlpha(g * 0.95);
    }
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
      p.liftShown += (p.lift - p.liftShown) * (1 - Math.exp(-dtMs / 45));
      this.place(p);
    }
  }

  private release(i: number): void {
    const p = this.live[i];
    this.live[i] = this.live[this.live.length - 1];
    this.live.pop();
    for (const g of p.imgs) { p.c.remove(g); g.setVisible(false); this.imgPool.push(g); }
    if (p.glow) { p.c.remove(p.glow); p.glow.setVisible(false); this.glowPool.push(p.glow); }
    p.c.setVisible(false).setActive(false);
    this.containerPool.push(p.c);
  }

  clear(): void { while (this.live.length) this.release(this.live.length - 1); }
}
