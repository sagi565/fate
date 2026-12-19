// Skill "signatures": the distinct cast flourish, trail, motion and impact of every skill.
// Everything here is presentation only — server positions stay authoritative; motions are drawn
// as offsets around the true path and impacts happen where the server says the skill ended.
import type Phaser from 'phaser';
import { FxCtx, particleLook, pick, rnd, type Style } from './kit';
import { darken, lighten, mix } from './color';
import { SIGIL, SMOKE_FRAMES } from './textures';
import type { Emit, LayerName } from './particles';
import type { CastFx, Impact, Motion, SkillStyle, Trail } from './style';

const TAU = Math.PI * 2;
const GLYPH_ELEMENTS = new Set(['fire', 'water', 'ice', 'lightning', 'nature', 'dark', 'void', 'light', 'earth', 'wind', 'metal', 'spirit']);
export const glyphFrame = (element: string): string => `g_${GLYPH_ELEMENTS.has(element) ? element : 'none'}`;

/** A style that remembers the skill signature it came from (stored per caster in ctx.ownerStyles). */
export interface SkinnedStyle extends Style { skin?: SkillStyle; castAt?: number }

/** Is this effect allowed to move the camera? (only the local player's own skills) */
const mine = (ctx: FxCtx, owner?: string): boolean => !ctx.localId || !owner || owner === ctx.localId;

/** Moving anchor: a point orbiting (cx, cy) — used with Emit.follow. */
function orbit(cx: number, cy: number, r: number, w: number, phase: number, squash = 1, from = performance.now()): () => { x: number; y: number } {
  return () => {
    const t = (performance.now() - from) / 1000;
    return { x: cx + Math.cos(phase + w * t) * r, y: cy + Math.sin(phase + w * t) * r * squash };
  };
}

/** Forked lightning between two points: a soft halo strand + a crisp core, plus a stray branch. */
export function bolt(ctx: FxCtx, x0: number, y0: number, x1: number, y1: number, color: number, life = 140, width = 1, o: { owner?: string; layer?: LayerName; delay?: number } = {}): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 2) return;
  const segs = Math.max(3, Math.min(10, Math.round(len / 14)));
  let px = x0, py = y0;
  const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  const layer = o.layer ?? 'front';
  for (let i = 1; i <= segs; i++) {
    const t = i / segs, off = i === segs ? 0 : rnd(-1, 1) * Math.min(14, len * 0.12);
    const qx = x0 + (x1 - x0) * t + nx * off, qy = y0 + (y1 - y0) * t + ny * off;
    const l = Math.hypot(qx - px, qy - py), a = Math.atan2(qy - py, qx - px), mx = (px + qx) / 2, my = (py + qy) / 2;
    ctx.p.emit({ frame: 'beam', x: mx, y: my, rot: a + Math.PI / 2, life: life * 1.3, delay: o.delay, scale: (width * 7) / 16, scaleY: (l + 1) / 64 / ((width * 7) / 16), alpha: [0.75, 0], fadeOut: 0.7, tint: color, blend: 'add', layer, owner: o.owner });
    ctx.p.emit({ frame: 'beam', x: mx, y: my, rot: a + Math.PI / 2, life, delay: o.delay, scale: (width * 1.6) / 16, scaleY: (l + 1) / 64 / ((width * 1.6) / 16), alpha: [1, 0], fadeOut: 0.5, tint: 0xffffff, blend: 'add', layer, owner: o.owner });
    if (i > 1 && i < segs && Math.random() < 0.3) {
      const ba = a + rnd(0.5, 1.1) * (Math.random() < 0.5 ? -1 : 1), bl = rnd(6, 14);
      ctx.p.emit({ frame: 'beam', x: px + Math.cos(ba) * bl / 2, y: py + Math.sin(ba) * bl / 2, rot: ba + Math.PI / 2, life: life * 0.8, delay: o.delay, scale: (width * 1.2) / 16, scaleY: bl / 64 / ((width * 1.2) / 16), alpha: [0.9, 0], tint: lighten(color, 0.5), blend: 'add', layer, owner: o.owner });
    }
    px = qx; py = qy;
  }
  ctx.p.emit({ frame: 'core', x: x1, y: y1, life: life * 0.8, delay: o.delay, scale: [0.5 * width, 0.15], alpha: [1, 0], tint: lighten(color, 0.6), blend: 'add', layer, owner: o.owner });
}

// ============================================================================ cast flourishes
export interface CastSpot { x: number; y: number; bx: number; by: number; facing: 1 | -1; dirX: number; dirY: number; owner: string; element: string; ultimate: boolean }

export function castFlourish(ctx: FxCtx, kind: CastFx, k: CastSpot, s: Style, skin: SkillStyle): void {
  const f = k.facing, sc = skin.scale * (k.ultimate ? 1.35 : 1), owner = k.owner;
  const hx = k.bx + f * 9 + k.dirX * 4, hy = k.by - 3 + k.dirY * 4;
  switch (kind) {
    case 'none':
      ctx.p.emit({ frame: 'flare', x: hx, y: hy, life: 160, scale: [0.25, 0.5], rot: skin.rot, alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
      return;
    case 'circle': {
      // a turning casting circle under the feet + an upright one in front of the hand
      const r = 0.42 * sc;
      ctx.p.emit({ frame: 'circle', atlas: SIGIL, x: k.x, y: k.y - 1, layer: 'ground', rot: skin.rot, vrot: 1.4 * skin.hand, life: 950, scale: [r * 0.3, r], scaleEase: 'pop', scaleY: 0.3, alpha: [1, 0.4], fadeIn: 0.05, fadeOut: 0.4, tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'circleInner', atlas: SIGIL, x: k.x, y: k.y - 1, layer: 'ground', vrot: -2.6 * skin.hand, life: 900, scale: [r * 0.2, r * 0.75], scaleEase: 'pop', scaleY: 0.3, alpha: [0.9, 0.3], fadeOut: 0.4, tint: s.primary, blend: 'add', owner });
      ctx.p.emit({ frame: 'decal', x: k.x, y: k.y, layer: 'ground', life: 900, scale: [r * 0.4, r * 1.05], scaleEase: 'out', alpha: [0.5, 0], tint: s.primary, blend: 'add', owner });
      const vx = hx + f * 8;
      ctx.p.emit({ frame: 'circle', atlas: SIGIL, x: vx, y: hy, rot: 0, life: 520, scale: [0.06 * sc, 0.26 * sc * 0.34], scaleEase: 'pop', scaleY: 1 / 0.34, alpha: [1, 0], fadeOut: 0.5, tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: glyphFrame(k.element), atlas: SIGIL, x: k.x, y: k.y - 4, vy: -26, life: 800, scale: [0.2 * sc, 0.32 * sc], alpha: [0.95, 0], fadeIn: 0.15, tint: lighten(s.glow, 0.3), blend: 'add', owner });
      // motes rising off the rim
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU, rr = 26 * sc;
        ctx.p.emit({ frame: pick(['p2', 'star4']), atlas: 'px', x: k.x + Math.cos(a) * rr, y: k.y - 1 + Math.sin(a) * rr * 0.3, vy: rnd(-70, -35), life: rnd(500, 800), delay: rnd(0, 250), tint: [0xffffff, s.glow], blend: 'add', flicker: 0.3, owner });
      }
      return;
    }
    case 'glyph': {
      // a big element sigil blooms in front of the caster, holds, then bursts into its particles
      const gx = hx + f * 18, gy = hy - 4;
      ctx.p.emit({ frame: 'glow', x: gx, y: gy, life: 520, scale: [0.6 * sc, 1.0 * sc], alpha: [0.85, 0], tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'circle', atlas: SIGIL, x: gx, y: gy, vrot: 1.2 * skin.hand, life: 560, scale: [0.2 * sc, 0.4 * sc], scaleEase: 'out', alpha: [0.7, 0], tint: s.primary, blend: 'add', owner });
      ctx.p.emit({ frame: glyphFrame(k.element), atlas: SIGIL, x: gx, y: gy, rot: skin.rot * 0.4, vrot: 0.5 * skin.hand, life: 560, scale: [0.18 * sc, 0.5 * sc], scaleEase: 'pop', alpha: [1, 0], fadeOut: 0.35, tint: lighten(s.glow, 0.2), blend: 'add', owner });
      ctx.p.emit({ frame: 'circleInner', atlas: SIGIL, x: gx, y: gy, vrot: -3 * skin.hand, life: 520, scale: [0.2 * sc, 0.42 * sc], scaleEase: 'out', alpha: [0.8, 0], tint: s.primary, blend: 'add', owner });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        ctx.p.emit({ frame: 'star4', atlas: 'px', x: 0, y: 0, life: 520, scale: [1.2, 0.4], tint: [0xffffff, s.glow], blend: 'add', owner, follow: orbit(gx, gy, 22 * sc, 5 * skin.hand, a) });
      }
      ctx.scene.time.delayedCall(360, () => {
        ctx.styled(s, gx, gy, 10, { speed: 140, owner, life: 500 });
        ctx.ring(gx, gy, s.glow, 28 * sc, 240, { owner });
      });
      return;
    }
    case 'charge': {
      // energy is drawn in to the hand, a core swells, then pops on release
      for (let i = 0; i < 16; i++) {
        const a = rnd(0, TAU), d = rnd(28, 46) * sc, life = rnd(200, 300);
        ctx.p.emit({ frame: 'streak', x: hx + Math.cos(a) * d, y: hy + Math.sin(a) * d, vx: -Math.cos(a) * d / (life / 1000), vy: -Math.sin(a) * d / (life / 1000), rot: a + Math.PI, life, delay: rnd(0, 120), scale: [0.22, 0.06], alpha: [0.2, 1], fadeOut: 0.15, tint: [s.glow, 0xffffff], blend: 'add', owner });
      }
      ctx.p.emit({ frame: 'shock', x: hx, y: hy, life: 300, scale: [0.6 * sc, 0.05], scaleEase: 'in', alpha: [0.2, 0.9], fadeOut: 0.1, tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'core', x: hx, y: hy, life: 330, scale: [0.2, 0.9 * sc], scaleEase: 'in', alpha: [0.6, 1], fadeOut: 0.1, tint: lighten(s.glow, 0.5), blend: 'add', owner, flicker: 0.15 });
      ctx.scene.time.delayedCall(300, () => {
        ctx.flashAt(hx, hy, s.glow, 26 * sc, { owner });
        ctx.p.emit({ frame: 'rays', atlas: SIGIL, x: hx, y: hy, rot: rnd(0, TAU), life: 220, scale: [0.15 * sc, 0.45 * sc], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
      });
      return;
    }
    case 'whirl': {
      // a cyclone wraps the caster: spiral sheet + orbiting streaks + whipped-up particles
      ctx.p.emit({ frame: 'swirl', atlas: SIGIL, x: k.bx, y: k.by, vrot: -9 * f, life: 620, scale: [0.25 * sc, 0.55 * sc], scaleEase: 'out', scaleY: 0.7, alpha: [0.8, 0], fadeIn: 0.1, tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'swirl', atlas: SIGIL, x: k.x, y: k.y - 2, layer: 'ground', vrot: -6 * f, life: 700, scale: [0.3 * sc, 0.6 * sc], scaleY: 0.3, alpha: [0.6, 0], tint: s.primary, blend: 'add', owner });
      for (let i = 0; i < 3; i++) ctx.p.emit({ frame: 'arc', x: k.bx, y: k.by - 6 + i * 8, rot: i * 2.1, vrot: -16 * f, life: 420, delay: i * 60, scale: [0.16 * sc, 0.3 * sc], scaleY: 0.45, alpha: [0.8, 0], tint: i ? s.glow : 0xffffff, blend: 'add', owner });
      for (let i = 0; i < 12; i++) {
        const look = particleLook(s, 0.9);
        ctx.p.emit({ ...look, atlas: look.atlas ?? 'px', frame: look.frame ?? 'p2', x: 0, y: rnd(-6, 6), ay: 0, vy: rnd(-40, -15), life: rnd(500, 750), owner, follow: orbit(k.bx, k.by + 6, rnd(14, 24) * sc, -10 * f, (i / 12) * TAU, 0.35) });
      }
      return;
    }
    case 'flare': {
      // a lens flare blooms at the hand: rays, anamorphic streak, hot core
      ctx.p.emit({ frame: 'rays', atlas: SIGIL, x: hx, y: hy, rot: skin.rot, vrot: 1.5 * skin.hand, life: 360, scale: [0.2 * sc, 0.6 * sc], scaleEase: 'out', alpha: [1, 0], tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'streak', x: hx + 14, y: hy, life: 260, scale: [0.6 * sc, 1.4 * sc], scaleY: 0.5, alpha: [0.9, 0], tint: lighten(s.glow, 0.4), blend: 'add', owner });
      ctx.p.emit({ frame: 'streak', x: hx - 14, y: hy, rot: Math.PI, life: 260, scale: [0.6 * sc, 1.4 * sc], scaleY: 0.5, alpha: [0.9, 0], tint: lighten(s.glow, 0.4), blend: 'add', owner });
      ctx.p.emit({ frame: 'flare', x: hx, y: hy, life: 300, scale: [0.5 * sc, 1.3 * sc], alpha: [1, 0], tint: s.primary, blend: 'add', owner });
      ctx.p.emit({ frame: 'core', x: hx, y: hy, life: 160, scale: [0.9 * sc, 0.3], alpha: [1, 0], tint: 0xffffff, blend: 'add', owner });
      for (let i = 0; i < 3; i++) ctx.p.emit({ frame: 'ring', x: hx - f * (10 + i * 9), y: hy + (i - 1) * 3, life: 300, delay: 40, scale: 0.1 + i * 0.05, alpha: [0.5, 0], tint: i % 2 ? s.secondary : s.glow, blend: 'add', owner });
      return;
    }
    case 'stomp': {
      // the ground is struck: cracked decal, dust ring racing out along the floor, debris
      ctx.p.emit({ frame: 'crack', atlas: SIGIL, x: k.x + f * 4, y: k.y, layer: 'ground', rot: rnd(0, TAU), life: 900, scale: [0.35 * sc, 0.42 * sc], scaleY: 0.3, alpha: [0.9, 0], fadeOut: 0.5, tint: darken(mix(s.primary, 0x5a4630, 0.6), 0.35), owner });
      ctx.p.emit({ frame: 'crack', atlas: SIGIL, x: k.x + f * 4, y: k.y, layer: 'ground', rot: rnd(0, TAU), life: 260, scale: [0.3 * sc, 0.42 * sc], scaleY: 0.3, alpha: [1, 0], tint: s.glow, blend: 'add', owner });
      ctx.groundRing(k.x, k.y, s.glow, 48 * sc, 380, { owner });
      ctx.groundRing(k.x, k.y, 0xffffff, 28 * sc, 220, { owner });
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1;
        ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: k.x + side * rnd(2, 10), y: k.y - 3, vx: side * rnd(60, 160) * sc, vy: rnd(-24, -6), drag: 3.5, life: rnd(450, 700), scale: [0.15, 0.4 * sc], scaleEase: 'out', alpha: [0.7, 0], rot: rnd(0, 6), vrot: rnd(-1, 1), tint: [0xe8dcc8, 0xa89880], layer: 'front', owner });
      }
      for (let i = 0; i < 10; i++) ctx.p.emit({ frame: pick(['chip', 'p2', 'dust']), atlas: 'px', x: k.x + rnd(-12, 12), y: k.y - 2, vx: rnd(-110, 110), vy: rnd(-220, -90), ay: 700, life: rnd(400, 650), vrot: rnd(-10, 10), tint: pick([0x8a7a5a, 0x6a5a40, s.primary]), owner });
      if (mine(ctx, owner)) ctx.shake(2.5, 180);
      return;
    }
  }
}

// ============================================================================ impacts
export interface ImpactOpts { owner?: string; power?: number; dir?: number; ground?: number }

/** The skill's signature landing. power ~0.3 (hit spark) .. 1.2 (big finisher). */
export function impactFx(ctx: FxCtx, kind: Impact, x: number, y: number, s: Style, skin: SkillStyle | undefined, o: ImpactOpts = {}): void {
  const pw = o.power ?? 1, sc = (skin?.scale ?? 1) * (0.55 + pw * 0.55), owner = o.owner, rot0 = skin?.rot ?? 0;
  const gy = o.ground ?? ctx.groundAt?.(x, y) ?? y + 20;
  const big = pw >= 0.8;
  switch (kind) {
    case 'burst': {
      ctx.flashAt(x, y, s.glow, 30 * sc, { owner });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + rot0 + rnd(-0.15, 0.15), v = rnd(140, 220) * sc;
        ctx.p.emit({ frame: 'streak', x: x + Math.cos(a) * 4, y: y + Math.sin(a) * 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 7, rot: a, life: 220, scale: [0.42 * sc, 0.1], alpha: [1, 0], tint: [0xffffff, s.primary], blend: 'add', owner });
      }
      ctx.ring(x, y, s.primary, 30 * sc, 260, { owner });
      ctx.sparks(x, y, s.glow, Math.round(6 + pw * 6), 240 * sc, { owner });
      ctx.styled(s, x, y, Math.round(4 + pw * 6), { speed: 140 * sc, owner });
      break;
    }
    case 'ring': {
      for (let i = 0; i < 3; i++) ctx.ring(x, y, i === 1 ? 0xffffff : i ? s.primary : s.glow, (26 + i * 16) * sc, 300 + i * 90, { owner, delay: i * 70 });
      ctx.ring(x, y, s.glow, 46 * sc, 420, { owner, scaleY: 0.35, delay: 40 });
      ctx.glow(x, y, s.glow, 40 * sc, 260, { owner });
      ctx.p.emit({ frame: 'core', x, y, life: 120, scale: [0.6 * sc, 0.2], tint: 0xffffff, blend: 'add', owner });
      break;
    }
    case 'shatter': {
      ctx.p.emit({ frame: 'crack', atlas: SIGIL, x, y, rot: rnd(0, TAU), life: 200, scale: [0.2 * sc, 0.34 * sc], alpha: [1, 0], tint: lighten(s.glow, 0.4), blend: 'add', owner });
      ctx.flashAt(x, y, lighten(s.primary, 0.3), 20 * sc, { owner });
      for (let i = 0; i < 10 + pw * 6; i++) {
        const a = rnd(0, TAU), v = rnd(80, 220) * sc;
        ctx.p.emit({ frame: 'shardPx', atlas: 'px', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, ay: 520, drag: 1, rot: rnd(0, 6), vrot: rnd(-14, 14), life: rnd(450, 750), scale: rnd(0.9, 1.6) * sc, tint: pick([0xffffff, lighten(s.primary, 0.4), s.primary, s.secondary]), owner });
      }
      for (let i = 0; i < 5; i++) ctx.p.emit({ frame: 'star4', atlas: 'px', x: x + rnd(-14, 14), y: y + rnd(-14, 14), life: rnd(250, 450), delay: rnd(40, 200), scale: [1.2, 0.2], tint: 0xffffff, blend: 'add', owner });
      break;
    }
    case 'splash': {
      ctx.flashAt(x, y, s.glow, 18 * sc, { owner });
      // crown of droplets thrown up and out, then a ripple on the floor
      for (let i = 0; i < 14 + pw * 8; i++) {
        const a = -Math.PI / 2 + rnd(-1.25, 1.25), v = rnd(110, 230) * sc;
        ctx.p.emit({ frame: 'drop', atlas: 'px', x: x + rnd(-4, 4), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 620, life: rnd(420, 700), align: true, scale: rnd(0.9, 1.5) * sc, tint: [lighten(s.primary, 0.6), s.primary], owner });
      }
      ctx.p.emit({ frame: 'arcWide', x, y: y + 2, rot: -Math.PI / 2, life: 260, scale: [0.12 * sc, 0.3 * sc], scaleY: 0.8, alpha: [0.8, 0], tint: lighten(s.primary, 0.4), blend: 'add', owner });
      ctx.smoke(x, y, mix(s.primary, 0xffffff, 0.7), 4, 14 * sc, { alpha: [0.4, 0], owner });
      ctx.groundRing(x, gy, s.primary, 40 * sc, 520, { owner });
      ctx.groundRing(x, gy, lighten(s.primary, 0.5), 24 * sc, 420, { owner, delay: 120 });
      break;
    }
    case 'crater': {
      ctx.flashAt(x, y, s.glow, 26 * sc, { owner });
      ctx.p.emit({ frame: 'crack', atlas: SIGIL, x, y: gy, layer: 'ground', rot: rnd(0, TAU), life: 1300, scale: 0.4 * sc, scaleY: 0.3, alpha: [0.85, 0], fadeIn: 0.02, fadeOut: 0.5, tint: 0x2a2018, owner });
      ctx.p.emit({ frame: 'decal', x, y: gy, layer: 'ground', life: 1200, scale: 0.4 * sc, scaleY: 0.9, alpha: [0.55, 0], fadeOut: 0.6, tint: 0x1a120c, owner });
      ctx.p.emit({ frame: 'crack', atlas: SIGIL, x, y: gy, layer: 'ground', rot: rnd(0, TAU), life: 320, scale: 0.38 * sc, scaleY: 0.3, alpha: [1, 0], tint: s.glow, blend: 'add', owner });
      for (let i = 0; i < 12 + pw * 6; i++) ctx.p.emit({ frame: pick(['chip', 'chip', 'p3', 'dust']), atlas: 'px', x: x + rnd(-10, 10), y: gy - 3, vx: rnd(-130, 130) * sc, vy: rnd(-260, -100) * sc, ay: 760, life: rnd(500, 800), vrot: rnd(-12, 12), scale: rnd(1, 1.8), tint: pick([0x8a7a5a, 0x5a4a34, darken(s.primary, 0.3)]), owner });
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: x + side * rnd(0, 10), y: gy - 4, vx: side * rnd(50, 130) * sc, vy: rnd(-40, -10), drag: 3, life: rnd(500, 800), scale: [0.15, 0.42 * sc], scaleEase: 'out', alpha: [0.65, 0], rot: rnd(0, 6), tint: [0xe0d4c0, 0x8a7a68], owner });
      }
      ctx.groundRing(x, gy, s.glow, 52 * sc, 400, { owner });
      if (big && mine(ctx, owner)) ctx.shake(3, 200);
      break;
    }
    case 'cross': {
      const a = rot0 * 0.5;
      ctx.p.emit({ frame: 'cross', atlas: SIGIL, x, y, rot: a, life: 260, scale: [0.2 * sc, 0.55 * sc], scaleEase: 'out', alpha: [1, 0], tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'cross', atlas: SIGIL, x, y, rot: a, life: 160, scale: [0.12 * sc, 0.4 * sc], scaleEase: 'out', alpha: [1, 0], tint: 0xffffff, blend: 'add', owner });
      for (const d of [Math.PI / 4, -Math.PI / 4]) ctx.p.emit({ frame: 'streak', x, y, rot: d + a, life: 200, delay: 30, scale: [1.2 * sc, 0.2], scaleY: 1.4, alpha: [0.9, 0], tint: s.primary, blend: 'add', owner });
      ctx.flashAt(x, y, s.glow, 16 * sc, { owner });
      ctx.sparks(x, y, s.glow, 6, 200 * sc, { owner });
      break;
    }
    case 'pillar': {
      const h = (90 + pw * 50) * sc;
      ctx.p.emit({ frame: 'pillar', atlas: SIGIL, x, y: gy + 2, originY: 1, life: 520, scale: [0.9 * sc, 0.5 * sc], scaleY: (h / 128) / (0.9 * sc), alpha: [1, 0], fadeIn: 0.04, fadeOut: 0.6, tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'pillar', atlas: SIGIL, x, y: gy + 2, originY: 1, life: 380, scale: [0.35 * sc, 0.15 * sc], scaleY: (h / 128) / (0.35 * sc), alpha: [1, 0], tint: 0xffffff, blend: 'add', owner });
      ctx.groundRing(x, gy, s.glow, 34 * sc, 420, { owner });
      ctx.p.emit({ frame: 'decal', x, y: gy, layer: 'ground', life: 520, scale: [0.2 * sc, 0.4 * sc], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
      for (let i = 0; i < 12; i++) ctx.p.emit({ frame: pick(['p2', 'star4', 'ember']), atlas: 'px', x: x + rnd(-8, 8) * sc, y: gy - rnd(0, h * 0.6), vy: rnd(-180, -80), life: rnd(300, 600), tint: [0xffffff, s.glow], blend: 'add', owner });
      ctx.flashAt(x, y, s.glow, 18 * sc, { owner });
      break;
    }
    case 'implode': {
      // everything is sucked into a dark point, then it pops
      ctx.p.emit({ frame: 'glow', x, y, life: 260, scale: [0.9 * sc, 0.1], scaleEase: 'in', alpha: [0.2, 0.9], fadeOut: 0.05, tint: darken(s.primary, 0.75), owner });
      ctx.p.emit({ frame: 'shock', x, y, life: 240, scale: [0.6 * sc, 0.02], scaleEase: 'in', alpha: [0.3, 1], fadeOut: 0.05, tint: s.glow, blend: 'add', owner });
      for (let i = 0; i < 14; i++) {
        const a = rnd(0, TAU), d = rnd(26, 42) * sc, life = rnd(180, 240);
        ctx.p.emit({ frame: 'streak', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d / (life / 1000), vy: -Math.sin(a) * d / (life / 1000), rot: a + Math.PI, life, scale: [0.3, 0.05], alpha: [0.3, 1], fadeOut: 0.1, tint: [s.glow, 0xffffff], blend: 'add', owner });
      }
      ctx.scene.time.delayedCall(230, () => {
        ctx.flashAt(x, y, s.glow, 30 * sc, { owner });
        ctx.ring(x, y, s.primary, 36 * sc, 260, { owner });
        ctx.p.emit({ frame: 'rays', atlas: SIGIL, x, y, rot: rnd(0, TAU), life: 260, scale: [0.2 * sc, 0.5 * sc], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
        ctx.styled(s, x, y, 8, { speed: 120 * sc, owner });
      });
      break;
    }
    case 'sparkle': {
      ctx.glow(x, y, s.glow, 46 * sc, 420, { owner });
      for (let i = 0; i < 16 + pw * 8; i++) {
        const a = rnd(0, TAU), d = rnd(0, 26) * sc;
        ctx.p.emit({ frame: pick(['star4', 'star7', 'star4', 'p2']), atlas: 'px', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * rnd(10, 50), vy: Math.sin(a) * rnd(10, 50) - 20, drag: 2, vrot: rnd(-4, 4), life: rnd(400, 800), delay: rnd(0, 160), scale: [rnd(1, 1.8), 0.2], flicker: 0.45, tint: pick([0xffffff, s.glow, lighten(s.primary, 0.4), s.secondary]), blend: 'add', owner });
      }
      ctx.p.emit({ frame: 'flare', x, y, life: 300, rot: rnd(0, 1), scale: [0.5 * sc, 1 * sc], alpha: [0.9, 0], tint: s.glow, blend: 'add', owner });
      break;
    }
    case 'stamp': {
      // a seal slams onto the target, flat and graphic; heavy
      ctx.p.emit({ frame: 'seal', atlas: SIGIL, x, y, rot: rot0, life: 460, scale: [0.6 * sc, 0.3 * sc], scaleEase: 'out', alpha: [1, 0], fadeOut: 0.55, tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'seal', atlas: SIGIL, x, y, rot: rot0, life: 160, scale: [0.34 * sc, 0.3 * sc], alpha: [1, 0], tint: 0xffffff, blend: 'add', owner });
      ctx.p.emit({ frame: 'seal', atlas: SIGIL, x, y: gy, layer: 'ground', rot: rot0, life: 900, scale: 0.32 * sc, scaleY: 0.3, alpha: [0.8, 0], fadeOut: 0.6, tint: s.primary, blend: 'add', owner });
      ctx.ring(x, y, 0xffffff, 40 * sc, 220, { owner, delay: 60 });
      ctx.sparks(x, y, s.glow, 8, 260 * sc, { owner, delay: 60 });
      if (big && mine(ctx, owner)) ctx.shake(3.5, 160);
      break;
    }
  }
}

// ============================================================================ trails
export interface TrailState { acc: number; lastX: number; lastY: number; boltX: number; boltY: number; boltAt: number; fresh: boolean }
export const newTrail = (x: number, y: number): TrailState => ({ acc: 0, lastX: x, lastY: y, boltX: x, boltY: y, boltAt: 0, fresh: true });

/** Continuous trail behind a moving thing (projectile), called every frame. */
export function trailStep(ctx: FxCtx, kind: Trail, t: TrailState, x: number, y: number, dtMs: number, s: Style, size: number, owner: string, sprite?: Phaser.GameObjects.Sprite, layer: LayerName = 'entities'): void {
  if (t.fresh) { t.fresh = false; t.lastX = t.boltX = x; t.lastY = t.boltY = y; return; }
  const mvx = x - t.lastX, mvy = y - t.lastY, moved = Math.hypot(mvx, mvy);
  if (moved > 90) { t.lastX = t.boltX = x; t.lastY = t.boltY = y; return; } // teleport (blink hop): no streak across
  const dir = Math.atan2(mvy, mvx), back = dir + Math.PI;
  t.acc += dtMs;
  const ribbon = (w: number, alpha: number, tint: number, life = 240, blend: Emit['blend'] = 'add') => {
    if (moved < 0.5) return;
    const seg = { frame: 'beam', x: x - mvx / 2, y: y - mvy / 2, rot: dir + Math.PI / 2, scale: w / 16, scaleY: (moved + 0.6) / 64 / (w / 16), fadeOut: 1, blend, layer, owner };
    ctx.p.emit({ ...seg, life, alpha: [alpha, 0], tint });
  };
  const every = (ms: number, fn: () => void) => { let n = 0; while (t.acc >= ms && n < 3) { t.acc -= ms; fn(); n++; } if (t.acc > ms * 3) t.acc = 0; };
  switch (kind) {
    case 'none': t.acc = 0; break;
    case 'ribbon':
      ribbon(12 * size, 0.5, s.primary, 480);
      ribbon(6 * size, 0.75, s.glow, 380);
      ribbon(2.2 * size, 1, 0xffffff, 240);
      every(70, () => ctx.p.emit({ ...particleLook(s, 0.8), atlas: particleLook(s).atlas ?? 'px', frame: particleLook(s).frame ?? 'p2', x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: Math.cos(back) * rnd(20, 50), vy: Math.sin(back) * rnd(20, 50), life: rnd(260, 420), owner, layer }));
      break;
    case 'afterimage':
      ribbon(4 * size, 0.35, s.glow, 160);
      every(34, () => {
        if (sprite && sprite.visible) ctx.p.emit({ frame: sprite.frame.name, atlas: sprite.texture.key, x: sprite.x, y: sprite.y, rot: sprite.rotation, flipX: sprite.flipX, life: 220, scale: [sprite.scaleX, sprite.scaleX * 0.9], scaleY: sprite.scaleY / sprite.scaleX, alpha: [0.55, 0], fadeOut: 1, tint: lighten(s.glow, 0.2), blend: 'add', layer, owner });
        else ctx.p.emit({ frame: 'glow', x, y, life: 200, scale: 0.3 * size, alpha: [0.5, 0], tint: s.glow, blend: 'add', layer, owner });
      });
      break;
    case 'sparkle':
      ribbon(3 * size, 0.5, s.glow, 200);
      every(26, () => ctx.p.emit({ frame: pick(['star4', 'star4', 'star7', 'p2']), atlas: 'px', x: x + rnd(-5, 5) * size, y: y + rnd(-5, 5) * size, vx: rnd(-12, 12), vy: rnd(-12, 18), drag: 2, vrot: rnd(-5, 5), life: rnd(350, 650), scale: [rnd(0.8, 1.4), 0.1], flicker: 0.45, tint: pick([0xffffff, s.glow, s.secondary]), blend: 'add', layer, owner }));
      break;
    case 'smoke':
      ribbon(5 * size, 0.35, s.glow, 160);
      every(40, () => ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: Math.cos(back) * 20 + rnd(-8, 8), vy: Math.sin(back) * 20 - 12, drag: 2, life: rnd(500, 800), scale: [0.12 * size, rnd(0.3, 0.45) * size], scaleEase: 'out', alpha: [0.55, 0], rot: rnd(0, 6), vrot: rnd(-1.5, 1.5), tint: [mix(s.primary, 0xe8e4ee, 0.65), mix(darken(s.primary, 0.4), 0x6a6478, 0.6)], layer, owner }));
      break;
    case 'fire':
      ribbon(7 * size, 0.5, mix(s.primary, 0xff6a20, 0.4), 180);
      ribbon(2.4 * size, 0.9, 0xfff0c0, 100);
      every(22, () => {
        ctx.p.emit({ frame: 'glow', x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: Math.cos(back) * 30 + rnd(-10, 10), vy: Math.sin(back) * 30 - rnd(40, 80), life: rnd(260, 420), scale: [0.2 * size, 0.04], scaleY: 1.8, alpha: [0.85, 0], tint: [0xffe08a, mix(s.primary, 0xff3a10, 0.5)], blend: 'add', layer, owner });
        if (Math.random() < 0.5) ctx.p.emit({ frame: 'ember', atlas: 'px', x, y, vx: rnd(-30, 30), vy: rnd(-90, -30), wobble: [3, 2], life: rnd(400, 700), tint: [0xffe08a, s.primary], blend: 'add', flicker: 0.4, layer, owner });
      });
      break;
    case 'ink': {
      const ink = darken(mix(s.primary, 0x1a1028, 0.55), 0.35);
      ribbon(9 * size, 0.75, ink, 420, 'normal');
      every(45, () => {
        ctx.p.emit({ frame: 'blot', atlas: SIGIL, x: x + rnd(-3, 3), y: y + rnd(-3, 3), rot: rnd(0, 6), life: rnd(500, 800), scale: [0.24 * size, rnd(0.06, 0.12)], alpha: [0.9, 0], tint: ink, layer, owner });
        if (Math.random() < 0.5) ctx.p.emit({ frame: 'drop', atlas: 'px', x, y, vx: rnd(-10, 10), vy: rnd(10, 40), ay: 400, life: rnd(400, 600), align: true, tint: ink, layer, owner });
      });
      break;
    }
    case 'pixels':
      every(24, () => {
        const c = pick([s.primary, s.secondary, s.glow, 0xffffff]);
        ctx.p.emit({ frame: 'bit', atlas: 'px', x: Math.round(x + rnd(-6, 6) * size), y: Math.round(y + rnd(-6, 6) * size), vx: rnd(-10, 10), vy: rnd(-10, 25), life: rnd(250, 500), scale: rnd(1, 2.2), flicker: 0.3, tint: c, blend: 'add', snap: true, layer, owner });
      });
      ribbon(3 * size, 0.35, s.glow, 120);
      break;
    case 'petals':
      ribbon(4 * size, 0.35, s.glow, 200);
      every(32, () => ctx.p.emit({ frame: pick(['petal', 'petal1']), atlas: 'px', x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: Math.cos(back) * 25 + rnd(-15, 15), vy: rnd(-15, 15), ay: 30, drag: 1.5, wobble: [6, 0.8], vrot: rnd(-5, 5), life: rnd(700, 1100), scale: rnd(1, 1.5), tint: pick([s.primary, s.secondary, lighten(s.primary, 0.5)]), layer, owner }));
      break;
    case 'lightning': {
      ribbon(4 * size, 0.55, s.glow, 160);
      ribbon(1.6 * size, 0.9, 0xffffff, 90);
      const now = performance.now();
      if (now - t.boltAt > 40 && moved > 0.2) {
        // a fresh jagged strand from a point behind the shot every few frames: reads as live current
        const L = rnd(26, 44) * size;
        bolt(ctx, x - Math.cos(dir) * L + rnd(-4, 4), y - Math.sin(dir) * L + rnd(-6, 6), x, y, s.glow, 120, 1.1 * size, { owner, layer });
        t.boltAt = now;
        if (Math.random() < 0.5) { const a = back + rnd(-1.4, 1.4); bolt(ctx, x, y, x + Math.cos(a) * 16 * size, y + Math.sin(a) * 16 * size, s.glow, 90, 0.7, { owner, layer }); }
      }
      break;
    }
    case 'frost':
      ribbon(7 * size, 0.4, lighten(s.primary, 0.6), 300);
      ribbon(2 * size, 0.8, 0xffffff, 140);
      every(30, () => {
        ctx.p.emit({ frame: pick(['snow', 'snowBig', 'shardPx']), atlas: 'px', x: x + rnd(-5, 5), y: y + rnd(-5, 5), vx: rnd(-10, 10), vy: rnd(5, 30), drag: 1.5, vrot: rnd(-4, 4), life: rnd(500, 800), tint: [0xffffff, lighten(s.primary, 0.5)], blend: 'add', layer, owner });
        if (Math.random() < 0.3) ctx.p.emit({ frame: pick(SMOKE_FRAMES), x, y, vx: rnd(-6, 6), vy: rnd(4, 14), life: rnd(500, 800), scale: [0.1, 0.3 * size], alpha: [0.35, 0], rot: rnd(0, 6), tint: 0xe8f8ff, layer, owner });
      });
      break;
  }
  t.lastX = x; t.lastY = y;
}

/** A one-shot puff of a trail's material (melee swings, dash steps, zone edges). */
export function trailBurst(ctx: FxCtx, kind: Trail, x: number, y: number, s: Style, n: number, owner?: string, dir?: number): void {
  for (let i = 0; i < n; i++) {
    const a = dir === undefined ? rnd(0, TAU) : dir + rnd(-0.7, 0.7), v = rnd(30, 90);
    const vx = Math.cos(a) * v, vy = Math.sin(a) * v;
    switch (kind) {
      case 'none': case 'ribbon': ctx.p.emit({ frame: 'p2', atlas: 'px', x, y, vx, vy, drag: 3, life: rnd(250, 400), tint: [0xffffff, s.glow], blend: 'add', owner }); break;
      case 'afterimage': ctx.p.emit({ frame: 'streak', x, y, rot: a, vx, vy, life: 180, scale: [0.4, 0.1], alpha: [0.7, 0], tint: s.glow, blend: 'add', owner }); break;
      case 'sparkle': ctx.p.emit({ frame: pick(['star4', 'star7']), atlas: 'px', x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: vx * 0.4, vy: vy * 0.4, drag: 2, life: rnd(350, 600), scale: [1.3, 0.2], flicker: 0.4, tint: pick([0xffffff, s.glow]), blend: 'add', owner }); break;
      case 'smoke': ctx.p.emit({ frame: pick(SMOKE_FRAMES), x, y, vx: vx * 0.5, vy: vy * 0.5 - 10, drag: 2, life: rnd(450, 700), scale: [0.1, 0.32], alpha: [0.5, 0], rot: rnd(0, 6), tint: mix(s.primary, 0xe0dce8, 0.6), owner }); break;
      case 'fire': ctx.p.emit({ frame: 'glow', x, y, vx: vx * 0.5, vy: -rnd(40, 90), life: rnd(250, 400), scale: [0.18, 0.03], scaleY: 1.8, alpha: [0.85, 0], tint: [0xffe08a, mix(s.primary, 0xff3a10, 0.5)], blend: 'add', owner }); break;
      case 'ink': ctx.p.emit({ frame: 'blot', atlas: SIGIL, x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: vx * 0.3, vy: vy * 0.3, rot: rnd(0, 6), life: rnd(400, 650), scale: [rnd(0.08, 0.15), 0.03], alpha: [0.85, 0], tint: darken(mix(s.primary, 0x1a1028, 0.55), 0.35), owner }); break;
      case 'pixels': ctx.p.emit({ frame: 'bit', atlas: 'px', x: Math.round(x + rnd(-6, 6)), y: Math.round(y + rnd(-6, 6)), vx: vx * 0.5, vy: vy * 0.5, life: rnd(250, 450), scale: rnd(1, 2), tint: pick([s.primary, s.secondary, s.glow]), blend: 'add', snap: true, owner }); break;
      case 'petals': ctx.p.emit({ frame: pick(['petal', 'petal1']), atlas: 'px', x, y, vx, vy: vy - 20, ay: 40, drag: 2, wobble: [5, 0.8], vrot: rnd(-5, 5), life: rnd(600, 900), scale: rnd(1, 1.4), tint: pick([s.primary, s.secondary, lighten(s.primary, 0.5)]), owner }); break;
      case 'lightning': if (i < 3) bolt(ctx, x, y, x + Math.cos(a) * rnd(10, 20), y + Math.sin(a) * rnd(10, 20), s.glow, 110, 0.7, { owner }); break;
      case 'frost': ctx.p.emit({ frame: pick(['snow', 'snowBig', 'shardPx']), atlas: 'px', x, y, vx, vy, drag: 2, vrot: rnd(-5, 5), life: rnd(400, 700), tint: [0xffffff, lighten(s.primary, 0.5)], blend: 'add', owner }); break;
    }
  }
}

// ============================================================================ motions
export interface MotionState { phase: number; blinkAt: number; bx: number; by: number; spin: number }
export const newMotion = (x: number, y: number, seed: number): MotionState => ({ phase: (seed % 1000) / 1000 * TAU, blinkAt: 0, bx: x, by: y, spin: 0 });

/**
 * Display offset of a projectile around its true (server) position.
 * `dir` is the travel direction, `age` ms since it appeared, `toCaster` the vector to the caster's body.
 */
export function motionOffset(m: Motion, st: MotionState, skin: SkillStyle, age: number, dir: number, size: number, toCaster?: { x: number; y: number }): { x: number; y: number } {
  const px = -Math.sin(dir), py = Math.cos(dir); // perpendicular (left of travel)
  const ux = Math.cos(dir), uy = Math.sin(dir);
  const tempo = skin.tempo, hand = skin.hand, k = Math.min(1, age / 90), amp = (0.8 + 0.4 * skin.vary) * Math.max(0.8, Math.min(1.6, size));
  switch (m) {
    case 'arc': { const u = Math.min(1, age / (560 * tempo)); return { x: 0, y: -26 * amp * Math.sin(Math.PI * u) }; }
    case 'wave': { const w = Math.sin(st.phase + (age / 1000) * TAU * 3.2 * tempo) * 11 * amp * k; return { x: px * w, y: py * w }; }
    case 'spiral': {
      const a = st.phase + (age / 1000) * TAU * 3.6 * tempo * hand, r = 10 * amp * k;
      return { x: px * Math.cos(a) * r + ux * Math.sin(a) * r * 0.7, y: py * Math.cos(a) * r + uy * Math.sin(a) * r * 0.7 };
    }
    case 'zigzag': {
      const per = 150 * tempo, ph = ((age + st.phase * 20) % per) / per, tri = ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4;
      const w = tri * 13 * amp * k; return { x: px * w, y: py * w };
    }
    case 'boomerang': {
      const u = Math.min(1, age / (650 * tempo)), w = Math.sin(Math.PI * u) * 30 * amp * hand;
      return { x: px * w, y: py * w };
    }
    case 'rain': { const u = Math.min(1, age / 260), e = 1 - (1 - u) * (1 - u); return { x: -ux * 30 * (1 - e), y: -150 * (1 - e) }; }
    case 'orbit': {
      if (!toCaster) return { x: 0, y: 0 };
      const T = 420 * tempo; if (age >= T) return { x: 0, y: 0 };
      const u = age / T, a = st.phase + u * TAU * 1.25 * hand, r = 24 * amp;
      const ox = toCaster.x + Math.cos(a) * r, oy = toCaster.y + Math.sin(a) * r * 0.7, b = 1 - u * u * u;
      return { x: ox * b, y: oy * b };
    }
    default: return { x: 0, y: 0 };
  }
}
