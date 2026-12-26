// Skill "signatures": the distinct cast flourish, trail, motion and impact of every skill.
// Everything here is presentation only — server positions stay authoritative; motions are drawn
// as offsets around the true path and impacts happen where the server says the skill ended.
import type Phaser from 'phaser';
import type { SkillForm, VisualBase } from '@fate/shared';
import { FxCtx, particleLook, pick, rnd, type Style } from './kit';
import { darken, lighten, mix } from './color';
import { SIGIL, SMOKE_FRAMES } from './textures';
import type { Emit, LayerName } from './particles';
import type { CastFx, Impact, Motion, SkillStyle, Trail } from './style';
import { easeIn, easeOut, stage, type Pen, type Pt } from './feel';
import { curl, dust, eruption, flame, gather, groundMark, jut, liveBolt, matter, pop, vine, type Tone } from './moments';

const TAU = Math.PI * 2;
const GLYPH_ELEMENTS = new Set(['fire', 'water', 'ice', 'lightning', 'nature', 'dark', 'void', 'light', 'earth', 'wind', 'metal', 'spirit']);
export const glyphFrame = (element: string): string => `g_${GLYPH_ELEMENTS.has(element) ? element : 'none'}`;

/** A style that remembers the skill signature it came from (stored per caster in ctx.ownerStyles). */
export interface SkinnedStyle extends Style {
  /** The signature form being played, and what its shots look like in snapshots. */
  form?: SkillForm; shot?: VisualBase;
  skin?: SkillStyle; castAt?: number;
  /** Size/force multiplier from the skill's kind and strength and the caster's rank (~0.75 .. 1.6). */
  power?: number;
  /** Caster rank as 0 (E) .. 5 (S): richer casters add extra layers, not just size. */
  tier?: number;
  ultimate?: boolean;
}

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
  liveBolt(ctx, x0, y0, x1, y1, color, life * 1.3, width, { layer: o.layer, delay: o.delay });
  ctx.p.emit({ frame: 'core', x: x1, y: y1, life: life * 0.8, delay: o.delay, scale: [0.4 * width, 0.12], alpha: [0.9, 0], tint: lighten(color, 0.4), blend: 'add', layer: o.layer ?? 'front', owner: o.owner });
}

// ============================================================================ cast flourishes
export interface CastSpot { x: number; y: number; bx: number; by: number; facing: 1 | -1; dirX: number; dirY: number; owner: string; element: string; ultimate: boolean; power?: number; /** Live position of the casting hand. */ hand?: () => Pt }

export function castFlourish(ctx: FxCtx, kind: CastFx, k: CastSpot, s: Style, skin: SkillStyle): void {
  const f = k.facing, pw = k.power ?? 1, sc = skin.scale * (k.ultimate ? 1.35 : 1) * (0.75 + pw * 0.25), owner = k.owner, el = k.element, st = stage(ctx);
  const hx = k.bx + f * 9 + k.dirX * 4, hy = k.by - 3 + k.dirY * 4, still = { x: hx, y: hy };
  const hand = k.hand ?? ((): Pt => still);
  switch (kind) {
    case 'none':
      gather(ctx, el, hand, 16 * sc, 90, s, 0.6 * sc);
      return;
    case 'circle': {
      castingCircle(ctx, k.x, k.y - 1, 34 * sc, s, skin.hand, 820);
      st.paint(820, (p, t) => p.add().blob(k.x, k.y, 36 * sc, 11 * sc, s.primary, 0.5 * (1 - t)), 'ground');
      gather(ctx, el, hand, 26 * sc, 130, s, 0.8 * sc);
      // the circle's rim lets its light go once the spell is away
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, rr = 32 * sc;
        ctx.p.emit({ frame: pick(['p2', 'star4']), atlas: 'px', x: k.x + Math.cos(a) * rr, y: k.y - 1 + Math.sin(a) * rr * 0.3, vy: rnd(-80, -35), drag: 1, life: rnd(450, 800), delay: 90 + rnd(0, 220), tint: [0xffffff, s.glow], blend: 'add', flicker: 0.3, owner });
      }
      return;
    }
    case 'glyph': {
      // the element's sign is written in the air ahead of the hand, then breaks into the element itself
      const gx = hx + f * 20, gy = hy - 4;
      gather(ctx, el, () => ({ x: gx, y: gy }), 30 * sc, 120, s, 0.7 * sc);
      ctx.p.emit({ frame: 'circle', atlas: SIGIL, x: gx, y: gy, vrot: 1.6 * skin.hand, life: 330, scale: [0.12 * sc, 0.36 * sc], scaleEase: 'out', alpha: [0.65, 0], fadeOut: 0.5, tint: s.primary, blend: 'add', owner });
      ctx.p.emit({ frame: glyphFrame(el), atlas: SIGIL, x: gx, y: gy, rot: skin.rot * 0.3, life: 330, scale: [0.16 * sc, 0.46 * sc], scaleEase: 'pop', alpha: [1, 0.2], fadeOut: 0.3, tint: lighten(s.glow, 0.15), blend: 'add', owner });
      ctx.scene.time.delayedCall(230, () => matter(ctx, el, gx, gy, s, { power: 0.4 * sc, dir: f > 0 ? 0 : Math.PI, owner }));
      return;
    }
    case 'charge': {
      gather(ctx, el, hand, 46 * sc, 140, s, 1.25 * sc);
      st.paint(150, (p, t) => { const c = hand(), r = 34 * sc * (1 - easeIn(t)); p.add().oval(c.x, c.y, r, r, 1.6 + t * 1.6, s.glow, 0.25 + 0.6 * t); });
      ctx.scene.time.delayedCall(130, () => {
        const c = hand();
        pop(ctx, c.x, c.y, s.primary, 11 * sc, owner);
        st.paint(230, (p, t) => { p.add(); for (let i = 0; i < 10; i++) { const a = skin.rot + (i / 10) * TAU, L = (i % 2 ? 20 : 34) * sc * easeOut(t * 1.6); p.lens(c.x + Math.cos(a) * L * t, c.y + Math.sin(a) * L * t, c.x + Math.cos(a) * L, c.y + Math.sin(a) * L, 2.2 * (1 - t), i % 2 ? s.primary : s.glow, 1 - t); } });
      });
      return;
    }
    case 'whirl': {
      const at = (): Pt => { const c = hand(); return { x: c.x - f * 9, y: k.y - 2 }; };
      for (let i = 0; i < 7; i++) curl(ctx, at, rnd(18, 26) * sc, rnd(22, 32) * sc, -f * rnd(6, 9), (i / 7) * TAU, (i % 3 ? 1.8 : 2.8) * sc, rnd(380, 560), i % 2 ? s.primary : s.secondary, lighten(s.glow, 0.3), { squash: 0.3, rise: rnd(18, 54) * sc, len: 0.42, delay: i * 28, layer: i % 2 ? 'behind' : 'front' });
      dust(ctx, k.x, k.y, 4, 24 * sc, { owner });
      for (let i = 0; i < 9; i++) {
        const look = particleLook(s, 0.9);
        ctx.p.emit({ ...look, atlas: look.atlas ?? 'px', frame: look.frame ?? 'p2', x: 0, y: rnd(-6, 6), ay: 0, vy: rnd(-55, -20), life: rnd(450, 700), owner, follow: orbit(k.bx, k.by + 6, rnd(16, 26) * sc, -10 * f, (i / 9) * TAU, 0.35) });
      }
      return;
    }
    case 'flare': {
      gather(ctx, el, hand, 24 * sc, 80, s, 0.9 * sc);
      st.paint(340, (p, t) => { // light breaks out of the closed hand: turning blades, then one wide glint
        const c = hand(), g = easeOut(t * 2), f1 = 1 - t;
        p.add();
        for (let i = 0; i < 12; i++) { const a = skin.rot + (i / 12) * TAU + t * 0.7 * skin.hand, L = (i % 3 ? 20 : 34) * sc * g; p.lens(c.x + Math.cos(a) * L * 0.18, c.y + Math.sin(a) * L * 0.18, c.x + Math.cos(a) * L, c.y + Math.sin(a) * L, (i % 3 ? 1.6 : 2.6) * f1, i % 3 ? s.primary : s.glow, 0.85 * f1, 0.25); }
        const W = 58 * sc * g; p.lens(c.x - W, c.y, c.x + W, c.y, 2 * f1, lighten(s.glow, 0.4), 0.9 * f1);
      });
      ctx.glow(hx, hy, s.primary, 40 * sc, 260, { layer: 'behind', owner });
      return;
    }
    case 'stomp': {
      const x = k.x + f * 5;
      groundMark(ctx, el === 'none' ? 'earth' : el, x, k.y, 34 * sc, s, owner, 1100);
      ctx.p.emit({ frame: 'crack', atlas: SIGIL, x, y: k.y, layer: 'ground', flipX: f < 0, life: 300, scale: [0.34 * sc, 0.46 * sc], scaleEase: 'out', scaleY: 0.3, alpha: [1, 0], tint: s.glow, blend: 'add', owner });
      st.paint(340, (p, t) => { const r = 56 * sc * easeOut(t * 1.2); p.add().oval(x, k.y, r, r * 0.24, 3.4 * (1 - t), s.glow, 0.85 * (1 - t)); }, 'ground');
      dust(ctx, x, k.y, 9, 46 * sc, { owner });
      for (let i = 0; i < 10; i++) st.chunk({ frame: pick(['chip', 'dust']), x: x + rnd(-16, 16), y: k.y - 2, vx: rnd(-100, 100), vy: rnd(-230, -90) * Math.sqrt(sc), floor: k.y + rnd(0, 3), life: rnd(650, 1000), scale: rnd(0.9, 2), tint: pick([0x8a7a5a, 0x6a5a40, mix(s.primary, 0x8a7a5a, 0.4)]) });
      if (mine(ctx, owner)) ctx.shake(2.5 * pw, 190);
      return;
    }
  }
}

/** A casting circle lying flat on the floor: it is drawn in perspective, so it can truly turn. */
export function castingCircle(ctx: FxCtx, x: number, gy: number, r: number, s: Tone, hand: number, life: number, layer: LayerName = 'ground'): void {
  stage(ctx).paint(life, (p, t, age) => {
    const g = easeOut(age / 170), f = t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1, R = r * g * (1 + 0.12 * (1 - f)), rot = age * 0.0016 * hand, sq = 0.3;
    p.add().oval(x, gy, R, R * sq, 1.5, s.glow, 0.95 * f, 36);
    p.oval(x, gy, R * 0.82, R * 0.82 * sq, 0.8, s.primary, 0.9 * f, 32);
    p.oval(x, gy, R * 0.4, R * 0.4 * sq, 0.9, s.glow, 0.7 * f, 22);
    for (let i = 0; i < 6; i++) { // hexagram
      const a = rot + (i / 6) * TAU, b = a + TAU / 3;
      p.lens(x + Math.cos(a) * R * 0.82, gy + Math.sin(a) * R * 0.82 * sq, x + Math.cos(b) * R * 0.82, gy + Math.sin(b) * R * 0.82 * sq, 0.9, s.glow, 0.75 * f);
    }
    for (let i = 0; i < 18; i++) { // marks travelling the other way round the rim
      const a = -rot * 1.7 + (i / 18) * TAU, c = Math.cos(a), d = Math.sin(a) * sq, k = i % 3 ? 0.88 : 0.84;
      p.lens(x + c * R * k, gy + d * R * k, x + c * R * 0.98, gy + d * R * 0.98, 1, s.glow, 0.8 * f);
    }
  }, layer);
}

// ============================================================================ impacts
export interface ImpactOpts {
  owner?: string; power?: number;
  /** Direction the blow travels (radians). */
  dir?: number;
  ground?: number;
  /** Only the graphic shape: the element's own reaction is already being drawn (per-hit sparks). */
  spark?: boolean;
}

/** The skill's signature landing. power ~0.3 (hit spark) .. 1.2 (big finisher). */
export function impactFx(ctx: FxCtx, kind: Impact, x: number, y: number, s: Style, skin: SkillStyle | undefined, o: ImpactOpts = {}): void {
  const lvl = (s as SkinnedStyle).power ?? 1, pw = (o.power ?? 1) * (0.7 + lvl * 0.3), sc = (skin?.scale ?? 1) * (0.55 + pw * 0.55), owner = o.owner, rot0 = skin?.rot ?? 0;
  const gy = o.ground ?? ctx.groundAt?.(x, y) ?? y + 20, dir = o.dir, st = stage(ctx), el = s.element;
  const big = pw >= 0.8, near = gy - y < 60, react = !o.spark;
  const land = (power: number): void => { if (react) matter(ctx, el, x, y, s, { power, dir, ground: gy, owner }); };
  switch (kind) {
    case 'burst': {
      // a jagged star of paint with a hot middle, thrown along the blow
      const n = 11, jag = Array.from({ length: n }, (_, i) => (i % 2 ? rnd(0.5, 0.7) : rnd(0.85, 1.15))), a0 = (dir ?? 0) + rot0, R = 25 * sc;
      st.paint(190, (p, t) => {
        const g = R * easeOut(t * 2.6), f = 1 - t * t, ox = dir === undefined ? 0 : Math.cos(dir) * g * 0.35, oy = dir === undefined ? 0 : Math.sin(dir) * g * 0.35;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * TAU, L = g * jag[i], w = 0.2, r1 = g * 0.42 * (1 - t);
          const tx = x + ox + Math.cos(a) * L, ty = y + oy + Math.sin(a) * L, bx = x + Math.cos(a - w) * r1, by = y + Math.sin(a - w) * r1, cx = x + Math.cos(a + w) * r1, cy = y + Math.sin(a + w) * r1;
          p.paint().tri(bx, by, s.primary, 0.85 * f, cx, cy, s.primary, 0.85 * f, tx, ty, s.primary, 0.15 * f);
          p.add().tri(bx, by, s.glow, f, cx, cy, s.glow, f, x + (tx - x) * 0.7, y + (ty - y) * 0.7, s.primary, 0);
        }
      });
      pop(ctx, x, y, s.glow, 15 * sc, owner);
      ctx.ring(x, y, s.primary, 27 * sc, 240, { owner });
      ctx.sparks(x, y, s.glow, Math.round(4 + pw * 5), 250 * sc, { owner, ...(dir === undefined ? {} : { dir, spread: 2 }) });
      if (react) ctx.styled(s, x, y, Math.round(2 + pw * 4), { speed: 140 * sc, owner });
      land(pw * 0.8);
      break;
    }
    case 'ring': {
      // pressure waves: discs of squeezed air stacked along the blow
      const a = dir ?? -Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      for (let i = 0; i < 3; i++) st.paint(260 + i * 60, (p, t) => {
        const g = easeOut(t * 1.3), R = (17 + i * 9) * sc * g, off = (i * 9 + 22 * g * (i - 0.6)) * sc * (dir === undefined ? 0 : 1), f = 1 - t, thin = dir === undefined ? 0.32 + i * 0.28 : 0.3;
        const cx = x + ca * off, cy = y + sa * off;
        p.add().ribbon(26, (u, q) => { const k = u * TAU, e = Math.cos(k) * R * thin, h = Math.sin(k) * R; q.x = cx + ca * e - sa * h; q.y = cy + sa * e + ca * h; }, () => 2.8 * f * sc + 0.3, () => 0.85 * f, i === 1 ? lighten(s.glow, 0.5) : s.glow);
      }, 'front', i * 45);
      ctx.glow(x, y, s.primary, 34 * sc, 220, { layer: 'behind', owner });
      land(pw * 0.75);
      break;
    }
    case 'shatter': {
      // the target's outline cracks like glass, then the panes fly
      const n = 9, a0 = rnd(0, TAU), len = Array.from({ length: n }, () => rnd(0.6, 1.1)), pane = mix(s.primary, 0xffffff, 0.35), R = 24 * sc;
      st.paint(320, (p, t) => {
        const crack = easeOut(t * 5), fly = t < 0.25 ? 0 : easeOut((t - 0.25) / 0.75), f = 1 - fly;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * TAU, b = a0 + ((i + 1) / n) * TAU, m = (a + b) / 2, ox = x + Math.cos(m) * fly * R * 0.9 + (dir === undefined ? 0 : Math.cos(dir) * fly * R * 0.7), oy = y + Math.sin(m) * fly * R * 0.9 + fly * fly * 9;
          const L1 = R * len[i] * crack, L2 = R * len[(i + 1) % n] * crack, k = 1 - fly * 0.55;
          p.paint().tri(ox, oy, pane, 0.25 * f, ox + Math.cos(a) * L1 * k, oy + Math.sin(a) * L1 * k, i % 2 ? pane : s.primary, 0.8 * f, ox + Math.cos(b) * L2 * k, oy + Math.sin(b) * L2 * k, i % 2 ? s.primary : 0xffffff, 0.6 * f);
          p.add().lens(ox, oy, ox + Math.cos(a) * L1 * k, oy + Math.sin(a) * L1 * k, 1, 0xffffff, 0.9 * f, 0.4);
        }
      });
      for (let i = 0; i < 5 + pw * 5; i++) { const a = dir === undefined ? rnd(0, TAU) : dir + rnd(-1.1, 1.1), v = rnd(80, 210) * sc; st.chunk({ frame: 'shardPx', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, floor: gy + rnd(-1, 3), life: rnd(550, 900), delay: 60, scale: rnd(0.9, 1.7) * sc, tint: pick([0xffffff, pane, s.primary, s.secondary]) }); }
      land(pw * 0.7);
      break;
    }
    case 'splash':
      ctx.glow(x, y, s.primary, 26 * sc, 180, { layer: 'behind', owner });
      matter(ctx, 'water', x, y, s, { power: o.spark ? 0.3 : pw, dir, ground: gy, owner });
      if (el !== 'water') land(pw * 0.5);
      break;
    case 'crater': {
      pop(ctx, x, y, s.glow, 16 * sc, owner);
      if (near) {
        groundMark(ctx, el === 'none' || el === 'wind' ? 'earth' : el, x, gy, 38 * sc, s, owner, 1500);
        ctx.p.emit({ frame: 'crack', atlas: SIGIL, x, y: gy, layer: 'ground', flipX: Math.random() < 0.5, life: 1400, scale: [0.34 * sc, 0.46 * sc], scaleEase: 'out', scaleY: 0.3, alpha: [0.85, 0], fadeOut: 0.5, tint: 0x1c130c, owner });
        dust(ctx, x, gy, Math.round(5 + pw * 4), 40 * sc, { owner, dir: dir === undefined ? undefined : Math.sign(Math.cos(dir)) || undefined });
        st.paint(300, (p, t) => { const r = 50 * sc * easeOut(t * 1.2); p.add().oval(x, gy, r, r * 0.24, 3.2 * (1 - t), s.glow, 0.8 * (1 - t)); }, 'ground');
        if (react) jut(ctx, 'rock', x, gy + 2, big ? 4 : 2, 17 * sc, 22 * sc, 620, { ...s, primary: mix(s.primary, 0x8a7458, 0.6) }, { fan: 0.9 });
      }
      for (let i = 0; i < 6 + pw * 6; i++) st.chunk({ frame: pick(['chip', 'chip', 'p3']), x: x + rnd(-10, 10), y: near ? gy - 3 : y, vx: rnd(-120, 120) * sc, vy: rnd(-280, -110) * Math.sqrt(sc), floor: gy + rnd(-1, 3), life: rnd(700, 1100), scale: rnd(1, 2.4), tint: pick([0x8a7a5a, 0x5a4a34, darken(s.primary, 0.3)]) });
      if (el !== 'earth' && el !== 'none') land(pw * 0.6);
      if (big && mine(ctx, owner)) ctx.shake(3, 220);
      break;
    }
    case 'cross': {
      // two cuts, one after the other
      const a = (dir ?? 0) + rot0 * 0.5, R = 34 * sc;
      for (const [i, d] of [0.62, -0.7].entries()) st.paint(210, (p, t) => {
        const c = Math.cos(a + d), n = Math.sin(a + d), head = easeOut(t * 3) * 2 - 1, tail = easeIn(t) * 1.6 - 1, f = 1 - t;
        p.paint().lens(x + c * R * tail, y + n * R * tail, x + c * R * head, y + n * R * head, 4.4 * sc * f, s.primary, 0.8 * f, 0.6);
        p.add().lens(x + c * R * tail, y + n * R * tail, x + c * R * head, y + n * R * head, 2.4 * sc * f, lighten(s.glow, 0.5), f, 0.6);
      }, 'front', i * 55);
      pop(ctx, x, y, s.glow, 11 * sc, owner);
      ctx.sparks(x, y, s.glow, 5, 210 * sc, { owner, dir: a, spread: 1.6 });
      land(pw * 0.7);
      break;
    }
    case 'pillar': {
      if (near) eruption(ctx, el, x, gy, (52 + pw * 44) * sc, s, { power: pw, owner });
      ctx.glow(x, y, s.primary, 30 * sc, 220, { layer: 'behind', owner });
      for (let i = 0; i < 7; i++) ctx.p.emit({ frame: pick(['p2', 'star4', 'ember']), atlas: 'px', x: x + rnd(-9, 9) * sc, y: gy - rnd(0, 30), vy: rnd(-190, -80), drag: 1, life: rnd(350, 650), delay: rnd(0, 120), tint: [0xffffff, s.glow], blend: 'add', owner });
      if (near && big) groundMark(ctx, el, x, gy, 30 * sc, s, owner);
      break;
    }
    case 'implode': {
      // everything nearby is dragged into one point, which then gives way
      const c = { x, y }, at = (): Pt => c, ink = darken(mix(s.primary, 0x120820, 0.5), 0.45), n = o.spark ? 5 : 8, R = 36 * sc;
      for (let i = 0; i < n; i++) curl(ctx, at, R * rnd(0.8, 1.25), 1, 2.2, (i / n) * TAU, 3.2 * sc, 190, i % 2 ? ink : s.primary, s.glow, { paint: i % 2 === 1, delay: rnd(0, 40), len: 0.7 });
      st.paint(210, (p, t) => { const r = 11 * sc * easeIn(t * 1.1); p.paint().oval(x, y, r * 0.5, r * 0.5, r * 0.55, ink, 0.95, 16); p.add().oval(x, y, r, r, 1.6, s.glow, 0.9, 18); });
      ctx.scene.time.delayedCall(180, () => {
        ctx.ring(x, y, s.glow, 34 * sc, 260, { owner });
        ctx.glow(x, y, s.primary, 40 * sc, 260, { layer: 'behind', owner });
        if (react) matter(ctx, el, x, y, s, { power: pw * 0.7, dir, ground: gy, owner });
      });
      break;
    }
    case 'sparkle': {
      ctx.glow(x, y, s.primary, 40 * sc, 360, { layer: 'behind', owner });
      matter(ctx, 'light', x, y, s, { power: pw * 0.8, owner });
      for (let i = 0; i < 9 + pw * 6; i++) {
        const a = rnd(0, TAU), d = rnd(0, 26) * sc;
        ctx.p.emit({ frame: pick(['star4', 'star7', 'star4', 'p2']), atlas: 'px', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * rnd(10, 60), vy: Math.sin(a) * rnd(10, 60) - 20, drag: 2, vrot: rnd(-4, 4), life: rnd(400, 850), delay: rnd(0, 160), scale: [rnd(1, 1.8), 0.2], flicker: 0.4, tint: pick([0xffffff, s.glow, lighten(s.primary, 0.4), s.secondary]), blend: 'add', owner });
      }
      if (el !== 'light' && el !== 'none') land(pw * 0.5);
      break;
    }
    case 'stamp': {
      // a seal slams down flat and heavy, and leaves its print
      ctx.p.emit({ frame: 'seal', atlas: SIGIL, x, y, rot: rot0, life: 340, scale: [0.6 * sc, 0.3 * sc], scaleEase: 'out', alpha: [0.95, 0], fadeOut: 0.55, tint: s.glow, blend: 'add', owner });
      ctx.p.emit({ frame: 'seal', atlas: SIGIL, x, y, rot: rot0, life: 260, scale: [0.5 * sc, 0.3 * sc], scaleEase: 'out', alpha: [0.7, 0], tint: s.primary, owner });
      if (near && react) { castingCircle(ctx, x, gy, 26 * sc, s, 0, 800); dust(ctx, x, gy, 4, 28 * sc, { owner }); }
      ctx.ring(x, y, s.glow, 36 * sc, 220, { owner, delay: 50 });
      ctx.sparks(x, y, s.glow, 6, 250 * sc, { owner, delay: 50 });
      land(pw * 0.65);
      if (big && mine(ctx, owner)) ctx.shake(3.5, 170);
      break;
    }
  }
}

// ============================================================================ swings
/** A pinch of the element flung off something moving fast (blade tips, dash wakes, beams). */
export function shed(ctx: FxCtx, el: string, x: number, y: number, dir: number, s: Tone, pw: number, floor?: number, owner?: string): void {
  const st = stage(ctx), c = Math.cos(dir), d = Math.sin(dir), v = rnd(60, 150);
  switch (el) {
    case 'fire': flame(ctx, x, y + 2, rnd(8, 14) * pw, 2.8 * pw, rnd(150, 260), s, { lean: -c * 0.9 }); break;
    case 'lightning': liveBolt(ctx, x, y, x + c * 17 * pw + rnd(-7, 7), y + d * 17 * pw + rnd(-7, 7), s.glow, 110, 0.6 * pw, { forks: 0 }); break;
    case 'ice': st.chunk({ frame: pick(['shardPx', 'snowBig']), x, y, vx: c * v, vy: d * v - 40, floor, life: rnd(450, 750), scale: rnd(0.9, 1.5), tint: pick([0xffffff, lighten(s.primary, 0.5)]) }); break;
    case 'water': st.chunk({ frame: 'drop', x, y, vx: c * v, vy: d * v - 50, floor, bounce: 0.1, life: rnd(450, 700), scale: rnd(0.9, 1.6), tint: lighten(s.primary, rnd(0.1, 0.6)) }); break;
    case 'earth': st.chunk({ frame: 'chip', x, y, vx: c * v, vy: d * v - 60, floor, life: rnd(500, 800), scale: rnd(0.9, 1.9), tint: pick([0x8a7a5a, 0xa89470, s.primary]) }); break;
    case 'metal': st.chunk({ frame: 'spark', x, y, vx: c * v * 1.3, vy: d * v * 1.3 - 40, floor, bounce: 0.6, life: rnd(350, 600), tint: 0xfff2c8, tintEnd: 0xff6a20, light: true }); break;
    case 'nature': ctx.p.emit({ frame: pick(['leaf0', 'leaf1']), atlas: 'px', x, y, vx: c * v * 0.6, vy: d * v * 0.6 - 20, ay: 90, drag: 2, wobble: [5, 0.9], vrot: rnd(-6, 6), life: rnd(600, 950), scale: rnd(1, 1.5), tint: pick([s.primary, s.secondary, 0x8ad850]), owner }); break;
    case 'dark': case 'void': ctx.p.emit({ frame: pick(SMOKE_FRAMES), x, y, vx: c * 24, vy: d * 24 - 8, life: rnd(350, 600), scale: [0.17 * pw, 0.04], alpha: [0.75, 0], rot: rnd(0, 6), tint: [darken(mix(s.primary, 0x1a0c2c, 0.5), 0.4), s.primary], owner }); break;
    default: ctx.p.emit({ frame: 'core', x, y, vx: c * v * 0.4, vy: d * v * 0.4 - 12, drag: 2, life: rnd(300, 600), scale: [0.2 * pw, 0.02], tint: [0xffffff, s.glow], blend: 'add', owner });
  }
}

export interface SwingOpts {
  /** Shoulder the arm turns around (re-read every frame, so the wake stays with a moving body). */
  at: () => Pt;
  r: number; from: number; to: number; ms: number; facing: 1 | -1;
  squash?: number; rot?: number; thick?: number; hang?: number; delay?: number; floor?: number; layer?: LayerName;
}

/** A blade's path: the edge races ahead, its wake stretches, thins and dies behind it. */
export function swing(ctx: FxCtx, s: SkinnedStyle, el: string, o: SwingOpts, owner?: string): void {
  const sq = o.squash ?? 1, rot = o.rot ?? 0, hang = o.hang ?? 150, span = o.to - o.from, tier = s.tier ?? 2, thick = o.thick ?? o.r * 0.42, sheds = 3 + Math.min(3, tier);
  const dark = el === 'dark' || el === 'void', body = dark ? darken(mix(s.primary, 0x1a0c2c, 0.45), 0.35) : darken(s.primary, 0.08), edge = dark ? s.glow : lighten(s.glow, 0.55);
  const fl = o.floor === undefined ? Infinity : o.floor + 2;
  let shedAt = 0;
  const run = (r: number, th: number, a: number, first: boolean) => (p: Pen, _t: number, age: number): void => {
    const k = Math.min(1, age / o.ms), head = 1 - Math.pow(1 - k, 2.4), tk = Math.max(0, (age - o.ms * 0.3) / (o.ms * 0.7 + hang)), tail = Math.min(head, tk * tk * (3 - 2 * tk)), f = age < o.ms ? 1 : 1 - (age - o.ms) / hang;
    const c = o.at(), a0 = o.from + span * tail, a1 = o.from + span * head;
    if (Math.abs(a1 - a0) < 0.02) return;
    const wake = th * (0.45 + 0.55 * f);
    if (first) p.paint().crescent(c.x, c.y, r, sq, rot, o.facing, a0, a1, wake, body, s.primary, 0.8 * f * a, fl);
    p.add().crescent(c.x, c.y, r, sq, rot, o.facing, a0, a1, wake * 0.8, s.primary, s.glow, (dark ? 0.35 : 0.65) * f * a, fl);
    p.crescent(c.x, c.y, r + 0.4, sq, rot, o.facing, a0 + (a1 - a0) * 0.2, a1, Math.max(1.4, wake * 0.16), s.glow, edge, f * a, fl);
    if (!first) return;
    const ex = Math.cos(a1), ey = Math.sin(a1) * sq, hx = c.x + (ex * Math.cos(rot) - ey * Math.sin(rot)) * o.facing * r, hy = Math.min(fl - 3, c.y + (ex * Math.sin(rot) + ey * Math.cos(rot)) * r);
    const tx = -Math.sin(a1) * o.facing * Math.sign(span), ty = Math.cos(a1) * sq * Math.sign(span);
    if (k < 1 && hy < fl - 3) p.lens(hx - tx * 9, hy - ty * 9, hx + tx * 7, hy + ty * 7, 2.6, edge, 0.95, 0.6);
    while (shedAt < sheds && head > (shedAt + 0.6) / sheds) { shedAt++; shed(ctx, el, hx, hy, Math.atan2(ty, tx), s, 0.8 + tier * 0.08, o.floor, owner); }
  };
  stage(ctx).paint(o.ms + hang, run(o.r, thick, 1, true), o.layer ?? 'front', o.delay);
  // strong casters cut the air twice: a thinner echo runs outside the blade
  if (tier >= 3) stage(ctx).paint(o.ms + hang, run(o.r * 1.13, thick * 0.4, 0.55, false), o.layer ?? 'front', (o.delay ?? 0) + 30);
  if (tier >= 5) stage(ctx).paint(o.ms + hang, run(o.r * 1.25, thick * 0.22, 0.4, false), o.layer ?? 'front', (o.delay ?? 0) + 55);
}

// ============================================================================ ultimates
/**
 * A short cinematic for the caster's own screen, in three beats: the world darkens and leans in
 * (~160 ms, already overlapping the hit), the element takes the whole screen, then it drains away.
 * The set piece comes from the element; the way it moves comes from the skill's motion.
 */
export function ultimateScene(ctx: FxCtx, k: CastSpot, s: SkinnedStyle, skin: SkillStyle, aim: Pt): void {
  const st = stage(ctx), el = k.element, V = ctx.viewRect(), L: LayerName = 'screen', f = k.facing, tier = s.tier ?? 2, rich = 0.8 + tier * 0.08, bottom = V.bottom, G = Math.min(V.bottom + 8, k.y + 8), cx = k.bx, cy = k.by;
  const dark = el === 'dark' || el === 'void', night = darken(mix(s.primary, 0x140c26, 0.75), 0.6);
  const at = (): Pt => (k.hand ? k.hand() : { x: cx, y: cy });
  // the dim is painted first in this layer, so everything the element does afterwards burns at full colour
  st.paint(1250, (p, t) => { const v = ctx.viewRect(), a = 0.58 * Math.min(1, t * 9) * (t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1), x1 = v.x + v.width + 40, y1 = v.y + v.height + 40; p.paint().quad(v.x - 40, v.y - 40, a, x1, v.y - 40, a, v.x - 40, y1, a, x1, y1, a, night, night); }, L);
  gather(ctx, el, at, 150, 210, s, 1.9, L);
  const rel = 150, seed = skin.seed % 1000, jit = (i: number): number => { const v = Math.sin(i * 127.1 + seed) * 43758.5; return v - Math.floor(v); };
  switch (el) {
    case 'fire': {
      // a wall of flame climbs out of the floor, nearest the caster first
      const n = Math.round(17 * rich);
      st.paint(900, (p, t) => p.add().blob(cx, G, V.width * 0.75 * easeOut(t * 2), V.height * 0.3, mix(s.primary, 0xff3a08, 0.4), 0.5 * (1 - t) * Math.min(1, t * 6)), L, rel);
      for (let i = 0; i < n; i++) { const u = (i + 0.7 * jit(i + 20)) / n, x = V.x + V.width * u, d = Math.abs(x - cx) / V.width; flame(ctx, x, G + 14 * jit(i + 11), V.height * (0.2 + 0.26 * jit(i)) * rich, V.width * (0.034 + 0.026 * jit(i + 5)), 620 + 260 * jit(i + 40), s, { delay: rel + d * 300, layer: L }); }
      for (let i = 0; i < 26; i++) ctx.p.emit({ frame: 'ember', atlas: 'px', x: V.x + rnd(0, V.width), y: G - rnd(0, 40), vy: rnd(-260, -110), drag: 0.4, wobble: [8, 1], life: rnd(700, 1200), delay: rel + rnd(0, 380), scale: rnd(1.4, 2.8), tint: [0xffe6a0, s.primary], blend: 'add', flicker: 0.3, layer: L });
      break;
    }
    case 'water': {
      // one great wave runs the length of the screen and breaks
      const H = V.height * 0.42 * rich, W = V.width * 0.3, deepC = darken(s.primary, 0.35), foam = lighten(s.primary, 0.75);
      st.paint(1050, (p, t, age) => {
        const x0 = (f > 0 ? V.x : V.right) + f * (-0.35 + 1.7 * t) * V.width, fade = t > 0.75 ? (1 - t) / 0.25 : 1, N = 36;
        const yAt = (x: number): number => { const d = ((x - x0) * f) / W, h = d > 0 ? Math.exp(-d * d * 16) : Math.exp(-d * d * 1.3); return G + 6 - H * h - Math.sin(x * 0.05 + age * 0.012) * 3 - 12 * fade; };
        p.paint();
        let px = V.x - 4, py = yAt(px);
        for (let i = 1; i <= N; i++) { const x = V.x - 4 + ((V.width + 8) * i) / N, y = yAt(x); p.quad(px, py, 0.8 * fade, x, y, 0.8 * fade, px, bottom + 8, 0.92 * fade, x, bottom + 8, 0.92 * fade, lighten(s.primary, 0.18), deepC); px = x; py = y; }
        p.add().ribbon(38, (u, q) => { q.x = V.x + V.width * u; q.y = yAt(q.x); }, () => 4.5, () => 0.85 * fade, foam, foam, 0.1);
        p.ribbon(38, (u, q) => { q.x = V.x + V.width * u; q.y = yAt(q.x) + 14 + Math.sin(u * 30 + age * 0.01) * 4; }, () => 3, () => 0.3 * fade, foam);
      }, L, rel - 60);
      for (let i = 0; i < 26; i++) { const u = i / 26; st.chunk({ frame: 'drop', x: V.x + V.width * (f > 0 ? u : 1 - u), y: G - H * 0.8, vx: f * rnd(40, 170), vy: rnd(-210, -60), delay: rel + u * 620, life: 900, scale: rnd(1.4, 2.8), tint: foam }); }
      break;
    }
    case 'ice':
      // the frame itself freezes: crystals grow in from the corners and shatter together
      for (const sd of [-1, 1]) {
        const x = sd < 0 ? V.x : V.right;
        jut(ctx, 'ice', x, bottom + 6, 5, V.height * 0.46 * rich, 26, 900, s, { base: -Math.PI / 2 - sd * 0.62, fan: 0.62, layer: L, delay: rel, width: 11 });
        jut(ctx, 'ice', x, V.y - 6, 4, V.height * 0.3 * rich, 22, 860, s, { base: Math.PI / 2 + sd * 0.7, fan: 0.55, layer: L, delay: rel + 70, width: 9 });
      }
      for (let i = 0; i < 26; i++) ctx.p.emit({ frame: pick(['snowBig', 'snow']), atlas: 'px', x: V.x + rnd(0, V.width), y: V.y + rnd(-10, V.height * 0.7), vx: f * rnd(20, 90), vy: rnd(30, 90), wobble: [8, 0.8], vrot: rnd(-2, 2), life: rnd(700, 1200), delay: rel + rnd(0, 250), scale: rnd(1.2, 2.6), fadeIn: 0.15, tint: 0xffffff, layer: L });
      break;
    case 'lightning':
      // the sky answers: strikes walk outward from the caster
      for (let i = 0; i < 4 + (tier > 3 ? 1 : 0); i++) {
        const sd = i % 2 ? 1 : -1, x = cx + sd * V.width * (0.06 + 0.1 * i), d = rel + i * 95;
        liveBolt(ctx, x + rnd(-50, 50), V.y - 10, x, k.y, s.glow, 300, 2.5 * rich, { layer: L, delay: d, forks: 3 });
        ctx.glow(x, k.y - 4, s.primary, 90, 300, { layer: L, delay: d });
        ctx.scene.time.delayedCall(d, () => matter(ctx, el, x, k.y - 6, s, { power: 0.6, ground: k.y, owner: k.owner }));
      }
      break;
    case 'earth': case 'metal':
      if (el === 'earth') {
        for (let i = 0; i < 12; i++) { const u = (i + 0.2 + 0.6 * jit(i + 30)) / 12, x = V.x + V.width * u, d = Math.abs(x - cx) / V.width; jut(ctx, 'rock', x, G + 10 * jit(i), 1, V.height * (0.1 + 0.5 * d) * rich * (0.8 + 0.4 * jit(i + 4)), 0, 880, s, { delay: rel + d * 300, layer: L, width: V.width * 0.04 }); }
        for (let i = 0; i < 6; i++) dust(ctx, V.x + (V.width * (i + 0.5)) / 6, G - 10, 2, 60);
        for (let i = 0; i < 22; i++) st.chunk({ frame: 'chip', x: V.x + rnd(0, V.width), y: G - rnd(0, 20), vx: rnd(-60, 60), vy: rnd(-420, -180), delay: rel + rnd(0, 300), life: 1100, scale: rnd(2, 4.2), tint: pick([0x8a7a5a, 0x6a5a40, s.primary]) });
      } else for (let i = 0; i < 4; i++) { // steel crosses the whole frame
        const a = [-0.42, 0.5, -0.12, 0.95][i] + skin.rot * 0.3, R = V.width * 0.62, c = Math.cos(a) * f, d = Math.sin(a);
        st.paint(420, (p, t) => { const h = easeOut(t * 3) * 2 - 1, tl = easeIn(t) * 2 - 1, w = 1 - t; p.paint().lens(cx + c * R * tl, cy + d * R * tl, cx + c * R * h, cy + d * R * h, 11 * w * rich, s.primary, 0.7 * w); p.add().lens(cx + c * R * tl, cy + d * R * tl, cx + c * R * h, cy + d * R * h, 5 * w * rich, 0xffffff, w); }, L, rel + i * 80);
        ctx.scene.time.delayedCall(rel + i * 80, () => matter(ctx, 'metal', cx + c * 50, cy + d * 50, s, { power: 0.6, ground: k.y }));
      }
      break;
    case 'wind': case 'spirit':
      // a gale (or a procession of souls) circles the caster and opens outward
      for (let i = 0; i < Math.round(11 * rich); i++) { const c = { x: cx, y: cy + 10 }, R = V.width * (0.12 + 0.4 * jit(i)); curl(ctx, () => c, R * 0.35, R, -f * (el === 'wind' ? 4.6 : 3) * (0.8 + 0.4 * jit(i + 9)), jit(i + 3) * TAU, el === 'wind' ? 4.6 : 3.6, 620 + 300 * jit(i + 5), s.primary, lighten(s.glow, 0.35), { squash: el === 'wind' ? 0.42 : 0.3, rise: el === 'wind' ? 24 : V.height * 0.3 * jit(i + 7), len: 0.4, delay: rel - 60 + i * 38, layer: L, alpha: 0.75 }); }
      if (el === 'spirit') castingCircle(ctx, cx, k.y, 120 * rich, s, skin.hand, 1000, L);
      break;
    case 'dark': case 'void': {
      // the light is swallowed: an iris closes to a rim around the caster, then tears open
      const far = V.width * 1.35;
      st.paint(1000, (p, t) => {
        const r = t < 0.22 ? far * (1 - easeOut(t / 0.22)) + 56 : t < 0.62 ? 56 + 3 * Math.sin(t * 30) : 56 + easeIn((t - 0.62) / 0.38) * far, a = t > 0.62 ? 1 - (t - 0.62) / 0.38 : Math.min(1, t * 6), N = 34;
        p.paint();
        for (let i = 0; i < N; i++) { const b = (i / N) * TAU, c = ((i + 1) / N) * TAU, w0 = 1 + 0.05 * Math.sin(b * 7 + t * 14), w1 = 1 + 0.05 * Math.sin(c * 7 + t * 14), q = r + V.width * 0.5, z = q + far; p.quad(cx + Math.cos(b) * r * w0, cy + Math.sin(b) * r * w0, 0.45 * a, cx + Math.cos(b) * q, cy + Math.sin(b) * q, 0.93 * a, cx + Math.cos(c) * r * w1, cy + Math.sin(c) * r * w1, 0.45 * a, cx + Math.cos(c) * q, cy + Math.sin(c) * q, 0.93 * a, night, night); p.quad(cx + Math.cos(b) * q, cy + Math.sin(b) * q, 0.93 * a, cx + Math.cos(b) * z, cy + Math.sin(b) * z, 0.93 * a, cx + Math.cos(c) * q, cy + Math.sin(c) * q, 0.93 * a, cx + Math.cos(c) * z, cy + Math.sin(c) * z, 0.93 * a, night, night); }
        p.add().ribbon(36, (u, q) => { const b = u * TAU, w = 1 + 0.05 * Math.sin(b * 7 + t * 14); q.x = cx + Math.cos(b) * r * w; q.y = cy + Math.sin(b) * r * w; }, () => 5, () => 0.8 * a, s.primary);
      }, L, 30);
      for (let i = 0; i < 9; i++) { const c = { x: cx, y: cy }; curl(ctx, () => c, V.width * (0.3 + 0.2 * jit(i)), 34, 1.6, (i / 9) * TAU, 7, 520, night, s.glow, { layer: L, delay: rel + i * 30, len: 0.6, alpha: 0.8 }); }
      if (el === 'void') for (let i = 0; i < 5; i++) { // rents in the air
        const x = cx + (jit(i) - 0.5) * V.width * 0.85, y = cy - V.height * (0.05 + 0.45 * jit(i + 3)), h = 26 + 40 * jit(i + 8), a = 1.2 + jit(i + 5) * 0.8;
        st.paint(520, (p, t) => { const g = Math.sin(Math.PI * Math.min(1, t * 1.05)), c = Math.cos(a) * h, d = Math.sin(a) * h; p.add().lens(x - c, y - d, x + c, y + d, 11 * g, s.primary, g); p.paint().lens(x - c * 0.9, y - d * 0.9, x + c * 0.9, y + d * 0.9, 6 * g, 0x05020a, g); }, L, rel + 60 + i * 60);
      }
      break;
    }
    case 'nature': {
      const n = 8;
      for (let i = 0; i < n; i++) { const u = i / (n - 1), x = V.x + V.width * u, d = Math.abs(u - 0.5) * 2; vine(ctx, x, G + 4, V.height * (0.28 + 0.4 * d) * rich, u < 0.5 ? 0.32 : -0.32, 1000, s, { delay: rel + (1 - d) * 160, layer: L, width: 5 }); }
      for (let i = 0; i < 28; i++) ctx.p.emit({ frame: pick(['petal', 'leaf0', 'leaf1', 'petal1']), atlas: 'px', x: V.x + rnd(0, V.width), y: G - rnd(0, V.height * 0.6), vx: f * rnd(20, 120), vy: rnd(-110, -20), ay: 60, drag: 1, wobble: [10, 0.7], vrot: rnd(-5, 5), life: rnd(800, 1300), delay: rel + rnd(0, 300), scale: rnd(1.6, 3), tint: pick([s.primary, s.secondary, lighten(s.primary, 0.4)]), layer: L });
      break;
    }
    case 'light': {
      // dawn breaks behind the caster: wide shafts swing slowly apart
      const n = 9, H = V.height * 1.2, sun = { x: cx, y: cy - 6 };
      st.paint(1000, (p, t) => {
        const g = easeOut(t * 2.4), fd = t > 0.45 ? 1 - (t - 0.45) / 0.55 : 1;
        p.add();
        for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i - (n - 1) / 2) / n) * 2.9 * (0.5 + 0.5 * g) + 0.05 * Math.sin(t * 5 + i), w = 0.075 + 0.05 * jit(i), R = H * g; p.tri(sun.x, sun.y, s.glow, 0.5 * fd, sun.x + Math.cos(a - w) * R, sun.y + Math.sin(a - w) * R, s.primary, 0, sun.x + Math.cos(a + w) * R, sun.y + Math.sin(a + w) * R, s.primary, 0); }
        p.oval(sun.x, sun.y, 44 * g, 44 * g, 3.2, s.glow, 0.8 * fd, 34); p.oval(sun.x, sun.y, 56 * g, 56 * g, 1.2, lighten(s.glow, 0.5), 0.7 * fd, 34);
      }, L, rel - 40);
      for (let i = 0; i < 18; i++) ctx.p.emit({ frame: 'core', x: V.x + rnd(0, V.width), y: V.y + rnd(0, V.height * 0.8), vy: rnd(14, 46), wobble: [9, 0.5], life: rnd(800, 1200), delay: rel + rnd(0, 250), scale: [rnd(0.2, 0.42), 0.04], fadeIn: 0.25, tint: s.glow, blend: 'add', layer: L });
      break;
    }
    default: {
      // sheer force: focus lines crowd the frame and point at the caster
      const n = 34;
      st.paint(620, (p, t, age) => {
        const step = Math.floor(age / 85), fd = 1 - t * t; p.add();
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + jit(i + step * 31) * 0.15, r0 = V.width * (0.3 + 0.14 * jit(i * 3 + step)), R = V.width * 0.8, c = Math.cos(a), d = Math.sin(a) * 0.7, w = 2.5 + 5 * jit(i + 77); p.tri(cx + c * r0, cy + d * r0, s.glow, 0, cx + c * R - d * w, cy + d * R + c * w, s.glow, 0.6 * fd, cx + c * R + d * w, cy + d * R - c * w, s.glow, 0.6 * fd); }
      }, L, 40);
      break;
    }
  }
  // how it moves
  switch (skin.motion) {
    case 'rain': case 'arc':
      for (let i = 0; i < 6; i++) skyfall(ctx, el, aim.x + rnd(-60, 60), ctx.groundAt?.(aim.x, aim.y) ?? k.y, s, { delay: rel + i * 70, layer: L, scale: 1.7, f, owner: k.owner });
      break;
    case 'spin': case 'spiral': case 'orbit': case 'wave': case 'boomerang':
      for (let i = 0; i < 5; i++) curl(ctx, at, 26, 90 + i * 16, 7 * skin.hand, (i / 5) * TAU, 4, 560, s.primary, s.glow, { squash: 0.45, layer: L, delay: rel + i * 40, len: 0.4 });
      break;
    case 'erupt':
      for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) eruption(ctx, el, cx + sd * (44 + i * 46), k.y, 66 + i * 22, s, { power: 0.9, delay: rel + i * 80, owner: k.owner });
      break;
    case 'blink': case 'chain': case 'zigzag':
      for (let i = 0; i < 5; i++) { const a = jit(i + 60) * 3, x = cx + (jit(i + 61) - 0.3) * 170 * f, y = cy + (jit(i + 62) - 0.6) * 70, R = 70; st.paint(170, (p, t) => { const w = 1 - t; p.add().lens(x - Math.cos(a) * R, y - Math.sin(a) * R, x + Math.cos(a) * R, y + Math.sin(a) * R, 4 * w, lighten(s.glow, 0.5), w); }, L, rel + i * 55); }
      break;
    default: { // beam, stream, straight: the whole charge leaves along the aim
      const R = V.width * 0.55;
      for (let i = 0; i < 7; i++) { const o = (i - 3) * 9, d = rel + jit(i) * 120; st.paint(300, (p, t) => { const h = easeOut(t * 1.6) * R, tl = easeIn(t) * R, w = 1 - t, x = cx - k.dirY * o, y = cy + k.dirX * o; p.add().lens(x + k.dirX * tl, y + k.dirY * tl, x + k.dirX * h, y + k.dirY * h, (4 - Math.abs(i - 3)) * 1.1 * w, i === 3 ? 0xffffff : s.glow, 0.85 * w, 0.8); }, L, d); }
    }
  }
  if (!dark) ctx.screenFlash(s.glow, 0.1, 260);
  ctx.scene.time.delayedCall(rel, () => ctx.shake(5 + tier * 0.5, 480));
}

/** Something of the element comes down out of the sky onto the floor. */
export function skyfall(ctx: FxCtx, el: string, x: number, gy: number, s: Tone, o: { delay?: number; f?: number; layer?: LayerName; scale?: number; owner?: string; power?: number } = {}): void {
  const sc = o.scale ?? 1, f = o.f ?? 1, H = 190, lean = rnd(34, 58) * f, life = 230, delay = o.delay ?? 0, dark = el === 'dark' || el === 'void', c0 = dark ? darken(s.primary, 0.6) : s.primary;
  if (el === 'lightning') liveBolt(ctx, x - lean, gy - H, x, gy, s.glow, 200, 1.5 * sc, { delay: delay + life - 60, layer: o.layer, forks: 2 });
  else stage(ctx).paint(life + 110, (p, t, age) => {
    const h = Math.min(1, age / life), k = h * h * 0.6 + h * 0.4, tl = Math.max(0, k - 0.42 + Math.max(0, (age - life) / 110) * 0.42), path = (u: number, q: Pt): void => { const v = tl + (k - tl) * u; q.x = x - lean * (1 - v); q.y = gy - H * (1 - v); };
    p.paint().ribbon(8, path, (u) => 4.4 * sc * u + 0.3, (u) => 0.8 * u, c0, s.primary, 0.5);
    p.add().ribbon(8, path, (u) => 3 * sc * u, (u) => u, s.primary, lighten(s.glow, 0.4), 0.2);
  }, o.layer ?? 'front', delay);
  ctx.scene.time.delayedCall(delay + life, () => { matter(ctx, el, x, gy - 4, s, { power: o.power ?? 0.34 * sc, ground: gy, dir: f > 0 ? 1.1 : 2.04, owner: o.owner }); ctx.glow(x, gy - 3, s.glow, 24 * sc, 160, { layer: 'behind', owner: o.owner }); });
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
