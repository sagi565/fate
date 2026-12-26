// ============================================================================
// A joint strike in the world: two threads of light, one in each name's colour,
// wind around each other between the two casters while they cast, pull tight,
// and burst in the middle as the blow leaves. Drawn over the characters, in plain
// colour: added light would turn white against a bright sky.
// ============================================================================
import Phaser from 'phaser';

export interface BondFxAt { x: number; y: number; height?: number }
interface Link { aId: string; bId: string; colors: [number, number]; t: number; a: BondFxAt | null; b: BondFxAt | null }

const WIND_MS = 600;   // as long as the cast itself
const END_MS = 1150;
const STEPS = 56;
const DEPTH = 262;     // just in front of the front skill effects

/** Very dark name colours would vanish in light: lift them. */
const bright = (hex: string): number => {
  const c = Phaser.Display.Color.HexStringToColor(/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#ffe08a');
  if (Math.max(c.red, c.green, c.blue) >= 130) return c.color;
  const up = (v: number) => Math.round(v + (255 - v) * 0.55);
  return Phaser.Display.Color.GetColor(up(c.red), up(c.green), up(c.blue));
};

export class BondFx {
  private links: Link[] = [];
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(scene: Phaser.Scene, private readonly find: (id: string) => BondFxAt | undefined) {
    this.g = scene.add.graphics().setDepth(DEPTH);
  }

  play(m: { aId: string; bId: string; colors: [string, string] }): void {
    this.links.push({ aId: m.aId, bId: m.bId, colors: [bright(m.colors[0]), bright(m.colors[1])], t: 0, a: null, b: null });
  }

  update(dt: number): void {
    if (!this.links.length) return;
    this.g.clear();
    for (const l of this.links) { l.t += dt; this.draw(l); }
    this.links = this.links.filter((l) => l.t < END_MS);
    if (!this.links.length) this.g.clear();
  }

  clear(): void { this.links = []; this.g.clear(); }
  destroy(): void { this.links = []; this.g.destroy(); }

  private draw(l: Link): void {
    const chest = (id: string, last: BondFxAt | null): BondFxAt | null => {
      const e = this.find(id);
      return e ? { x: e.x, y: e.y - (e.height ?? 44) * 0.55 } : last; // gone: the thread stays where it was
    };
    const a = l.a = chest(l.aId, l.a), b = l.b = chest(l.bId, l.b);
    if (!a || !b) return;
    const g = this.g, still = this.calm.matches;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len, ny = dx / len;
    const wind = Math.min(1, l.t / WIND_MS), after = Math.max(0, (l.t - WIND_MS) / (END_MS - WIND_MS));
    const fade = 1 - after;

    // the threads grow from each caster and meet, then pull tight
    const reach = Math.min(1, wind * 2.2);
    const turns = Math.max(1, Math.round(len / 90)) * Math.PI * 2;
    const swing = still ? 6 : (15 - 11 * wind) * Math.min(1, len / 60);
    const spin = still ? 0 : l.t * 0.014;
    for (let side = 0; side < 2; side++) {
      const color = l.colors[side]!;
      const at = (k: number) => {
        const u = side ? 1 - k : k;                       // each thread starts at its own name
        const off = Math.sin(u * turns + spin + side * Math.PI) * swing * Math.sin(u * Math.PI);
        return { x: a.x + dx * u + nx * off, y: a.y + dy * u + ny * off };
      };
      for (const [w, c, alpha] of [[11, color, 0.25], [5, color, 0.95], [1.4, 0xffffff, 0.85]] as const) {
        g.lineStyle(w * (1 - after * 0.6), c, alpha * fade);
        g.beginPath();
        for (let i = 0; i <= STEPS; i++) { const p = at((i / STEPS) * reach); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }
        g.strokePath();
      }
      // a ring around the caster, closing while they gather the blow
      const me = side ? b : a;
      if (!still && wind < 1) { g.lineStyle(2.5, color, 0.8 * wind); g.strokeCircle(me.x, me.y, 46 - 24 * wind); }
      g.fillStyle(color, 0.3 * fade); g.fillCircle(me.x, me.y, 13 + 5 * wind);
    }

    // the knot, then the burst
    if (reach >= 1) {
      const size = 5 + 9 * wind;
      g.fillStyle(l.colors[0], 0.6 * fade); g.fillCircle(mx - 3, my, size * 1.7);
      g.fillStyle(l.colors[1], 0.6 * fade); g.fillCircle(mx + 3, my, size * 1.7);
      g.fillStyle(0xffffff, 0.9 * fade); g.fillCircle(mx, my, size * 0.6);
    }
    if (after > 0 && !still) {
      const r = 14 + 100 * (1 - (1 - after) ** 3);
      g.lineStyle(7 * fade, l.colors[0], 0.8 * fade); g.strokeCircle(mx, my, r);
      g.lineStyle(4 * fade, l.colors[1], 0.9 * fade); g.strokeCircle(mx, my, r * 0.74);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + 0.2, from = r * 0.35, to = r * (i % 2 ? 1.25 : 0.95);
        g.lineStyle(2.4 * fade, l.colors[i % 2]!, fade);
        g.lineBetween(mx + Math.cos(ang) * from, my + Math.sin(ang) * from, mx + Math.cos(ang) * to, my + Math.sin(ang) * to);
      }
    }
  }
}
