// Signature forms: moves with a drawing of their own (the crossing three-blade dash, the flying cut, the
// spirit that rises behind the caster...). `playForm` draws those that happen around the caster and
// `flyForm` those that travel as a projectile. Everything else goes through the general renderers.
import type { EffectComponent, SkillForm, VisualBase } from '@fate/shared';
import { pick, rnd, type EntityRef, type FxCtx } from './kit';
import { darken, lighten, mix } from './color';
import { impactFx, shed, skyfall, swing, type SkinnedStyle } from './signature';
import { curl, dust, eruption, flame, gather, groundMark, jut, liveBolt, matter, pop, vine } from './moments';
import type { Impact } from './style';
import { backOut, easeIn, easeOut, stage, type Pen, type Pt } from './feel';
import { visualFrame, visualTexture } from './visuals';

const TAU = Math.PI * 2;

/** What a form needs to know about the cast. */
export interface FormCast {
  style: SkinnedStyle; owner: string; el: string; pw: number; tier: number; mine: boolean;
  x: number; y: number; bx: number; by: number; facing: 1 | -1;
  aimX: number; aimY: number;
  caster: () => EntityRef | undefined;
}
type Melee = Extract<EffectComponent, { type: 'melee' }>;

/** Forms drawn while they fly, from the projectile itself. */
export const FLYING: ReadonlySet<SkillForm> = new Set<SkillForm>(['flyslash', 'megaball', 'disc', 'dragon', 'wave', 'gunfire']);
const shadowy = (el: string): boolean => el === 'dark' || el === 'void';
const fade = (t: number, from: number): number => (t < from ? 1 : 1 - (t - from) / (1 - from));

/** The colours a form is built from: an opaque body that holds on bright maps, light over it, a hot core. */
interface Hues { body: number; main: number; glow: number; hot: number; deep: number }
function hues(s: SkinnedStyle, el: string): Hues {
  const dark = shadowy(el);
  return { body: dark ? darken(s.primary, 0.6) : darken(s.primary, 0.12), main: s.primary, glow: s.glow, hot: dark ? lighten(s.glow, 0.3) : lighten(s.glow, 0.7), deep: darken(s.primary, 0.72) };
}

class Scene {
  readonly st; readonly h: Hues; readonly s: SkinnedStyle; readonly f: 1 | -1; readonly pw: number; readonly el: string; readonly owner: string;
  constructor(readonly ctx: FxCtx, readonly k: FormCast) {
    this.st = stage(ctx); this.s = k.style; this.h = hues(k.style, k.el); this.f = k.facing; this.pw = k.pw; this.el = k.el; this.owner = k.owner;
  }
  /** What the ground gives when it is struck: steel and plain force throw up rock. */
  get solid(): string { return this.el === 'none' || this.el === 'metal' ? 'earth' : this.el; }
  get impact(): Impact { const i = this.s.skin?.impact ?? 'cross'; return i === 'pillar' && this.el === 'metal' ? 'cross' : i; }
  /** Body centre of the caster now. */
  private at: Pt = { x: 0, y: 0 };
  body = (): Pt => { const r = this.k.caster(); this.at.x = r?.x ?? this.k.x; this.at.y = r ? this.ctx.bodyY(r.y) : this.k.by; return this.at; };
  after(ms: number, fn: () => void): void { if (ms <= 0) fn(); else this.ctx.scene.time.delayedCall(ms, fn); }
  shake(px: number, ms: number): void { if (this.k.mine) this.ctx.shake(px, ms); }
  flash(a: number, ms: number, c = this.h.hot): void { if (this.k.mine) this.ctx.screenFlash(c, a, ms); }

  /** One cut hanging in the air: it opens from a point, burns white, and closes from behind. */
  mark(x: number, y: number, ang: number, len: number, w: number, delay = 0, life = 230): void {
    const c = Math.cos(ang) * len * 0.5, d = Math.sin(ang) * len * 0.5, h = this.h;
    this.st.paint(life, (p, t) => {
      const a = easeOut(t * 4), b = easeIn(Math.max(0, t - 0.25) * 1.3), g = 1 - b, x0 = x - c + 2 * c * b, y0 = y - d + 2 * d * b, x1 = x - c + 2 * c * a, y1 = y - d + 2 * d * a;
      p.paint().lens(x0, y0, x1, y1, w * 1.5 * g, h.body, 0.85 * g);
      p.add().lens(x0, y0, x1, y1, w * 1.9 * g, h.main, 0.6 * g); p.lens(x0, y0, x1, y1, w * 0.85 * g, h.glow, g); p.lens(x0, y0, x1, y1, w * 0.32 * g + 0.2, 0xffffff, g);
    }, 'front', delay);
  }

  /** Copies of the caster left along the way. */
  ghosts(x0: number, x1: number, n: number, ms: number): void {
    const spr = this.k.caster()?.sprite;
    if (!spr?.texture) return;
    for (let i = 0; i < n; i++) this.ctx.p.emit({ frame: spr.frame.name, atlas: spr.texture.key, x: x0 + ((x1 - x0) * i) / Math.max(1, n - 1), y: spr.y, originY: spr.originY, flipX: this.f < 0, life: 300, delay: (ms * i) / n, scale: spr.scaleX, alpha: [0.65, 0], fadeOut: 1, tint: [this.h.glow, this.h.main], layer: 'behind', owner: this.owner });
  }

  ring(x: number, y: number, r: number, squash: number, w: number, life: number, c: number, delay = 0, layer: 'front' | 'behind' | 'ground' = 'front'): void {
    this.st.paint(life, (p, t) => { const g = easeOut(t * 1.4), q = 1 - t; p.add().oval(x, y, r * g * (squash > 1 ? 1 / squash : 1), r * g * (squash > 1 ? 1 : squash), w * q + 0.2, c, 0.9 * q, 32); }, layer, delay);
  }

  debris(x: number, y: number, n: number, up: number, side: number, tint?: number): void {
    for (let i = 0; i < n; i++) this.st.chunk({ frame: 'chip', x: x + rnd(-14, 14), y: y - 2, vx: rnd(-side, side), vy: -rnd(up * 0.4, up), floor: y, life: rnd(600, 1000), scale: rnd(0.9, 2.2), tint: tint ?? pick([0x8a7a5a, 0x6a5a40, 0x574a3a]) });
  }

  fist(x: () => Pt, life: number, scale: readonly [number, number], delay = 0, alpha = 1): void {
    const key = visualTexture(this.ctx.scene, 'fist', this.s.primary, this.s.secondary);
    this.ctx.p.emit({ frame: visualFrame(this.ctx.scene, key), atlas: key, x: 0, y: 0, life, delay, flipX: this.f < 0, scale, scaleEase: 'out', alpha: [alpha, alpha], fadeOut: 0.3, owner: this.owner, follow: x });
  }

  /** Shock cones and speed streaks where something huge has just landed. */
  blow(x: number, y: number, size: number, dir: number): void {
    const { h, st } = this, c = Math.cos(dir), d = Math.sin(dir);
    st.paint(300, (p, t) => {
      const g = easeOut(t * 1.6), w = 1 - t; p.add();
      for (let i = 0; i < 3; i++) { const r = size * (0.7 + i * 0.35) * g, o = size * (i * 0.5) * g; p.ribbon(24, (u, q) => { const a = u * TAU, e = Math.cos(a) * r * 0.3, n = Math.sin(a) * r; q.x = x + c * (o + e) - d * n; q.y = y + d * (o + e) + c * n; }, () => 4 * w + 0.2, () => 0.9 * w, i ? h.main : h.glow); }
      for (let i = 0; i < 11; i++) { const a = dir + (i - 5) * 0.3, l = size * (i % 2 ? 1 : 1.7) * g; p.lens(x + Math.cos(a) * l * t, y + Math.sin(a) * l * t, x + Math.cos(a) * l, y + Math.sin(a) * l, 4 * w, i % 2 ? h.main : h.hot, w, 0.3); }
    });
    pop(this.ctx, x, y, h.main, size * 0.4, this.owner);
  }
}

// ============================================================================ around the caster
/** Draw component `i` of a form. True when the form took care of it. */
export function playForm(ctx: FxCtx, form: SkillForm, k: FormCast, c: EffectComponent, i: number): boolean {
  if (FLYING.has(form)) { if (c.type !== 'projectile') return false; launch(new Scene(ctx, k), form, c); return true; }
  const S = new Scene(ctx, k);
  switch (form) {
    case 'crossdash': if (i === 0 && c.type === 'dash') crossdash(S, c.distance); return true;
    case 'iai': if (c.type !== 'dash') return false; iai(S, c.distance); return true;
    case 'dome': case 'skybolt': case 'meteor': case 'grasp': case 'vortex': case 'timestop': {
      if (c.type !== 'zone') return false;
      const x = c.placement === 'target' ? k.aimX : c.placement === 'front' ? k.x + k.facing * c.radius : k.x;
      const near = c.placement === 'target' ? ctx.feetY(k.aimY) : k.y, y = ctx.groundAt?.(x, near - 6) ?? near;
      ({ dome, skybolt, meteor, grasp, vortex, timestop })[form](S, x, Math.abs(y - near) < 90 ? y : near, c.radius, c.durationMs);
      return true;
    }
    case 'aura': aura(S, c.type === 'transform'); return false; // the general renderer adds the stat's own sign
    default: break;
  }
  if (c.type !== 'melee') return false;
  const draw = MELEE[form];
  if (!draw) return false;
  draw(S, c);
  return true;
}

function crossdash(S: Scene, dist: number): void {
  const { ctx, k, h, f, st } = S, x0 = k.x, x1 = k.x + f * dist, y = k.by, ms = 130;
  S.ghosts(x0, x1, 5, ms); dust(ctx, x0, k.y, 5, 30, { dir: -f, owner: S.owner });
  // three blades drag three lines of light the whole way, crossing where the body passes
  for (let b = -1; b <= 1; b++) st.paint(330, (p, t) => {
    const a = easeOut(t * 2.6), tl = easeIn(Math.max(0, t - 0.2) * 1.25), g = 1 - t * t;
    const path = (u: number, q: Pt): void => { const v = tl + (a - tl) * u; q.x = x0 + (x1 - x0) * v; q.y = y + b * (18 - 36 * v) + Math.sin(v * Math.PI) * b * 5; };
    p.paint().ribbon(18, path, (u) => 6 * u * g, (u) => 0.8 * u * g, h.body, h.main, 0.2);
    p.add().ribbon(18, path, (u) => 4.4 * u * g, (u) => u * g, h.main, h.glow); p.ribbon(18, path, (u) => 1.4 * u * g, (u) => u * g, h.glow, 0xffffff, 0.4);
  }, 'front', (b + 1) * 14);
  // the cuts open only after they have gone by
  S.after(ms, () => {
    const mx = (x0 + x1) / 2 + f * dist * 0.12, L = 118 * S.pw;
    S.mark(mx, y, 0.72, L, 8, 0, 330); S.mark(mx, y, -0.72, L, 8, 35, 330); S.mark(mx, y + 2, 0, L * 1.35, 9, 75, 360);
    impactFx(ctx, 'cross', mx, y, S.s, S.s.skin, { owner: S.owner, power: 0.9, ground: k.y });
    dust(ctx, x1, k.y, 5, 26, { dir: f, owner: S.owner }); S.shake(3, 180);
  });
}

function iai(S: Scene, dist: number): void {
  const { ctx, k, h, f, st } = S, x0 = k.x, x1 = k.x + f * dist, y = k.by + 2;
  S.ghosts(x0, x0 + f * 4, 2, 40); S.ghosts(x1 - f * dist * 0.3, x1, 3, 60);
  st.paint(520, (p, t) => { // one line, thin as the edge
    const a = easeOut(t * 5), g = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
    p.paint().lens(x0, y, x0 + (x1 - x0) * a, y, 5 * g, h.deep, 0.8 * g); p.add().lens(x0, y, x0 + (x1 - x0) * a, y, 5 * g, h.main, 0.8 * g); p.lens(x0, y, x0 + (x1 - x0) * a, y, 1.8 * g, 0xffffff, g);
  });
  // a held breath, then everything on the line comes apart
  for (let i = 0; i < 6; i++) S.mark(x0 + (x1 - x0) * (0.2 + i * 0.13), y + rnd(-9, 9), (i % 2 ? 1 : -1) * rnd(0.7, 1.4), rnd(56, 84) * S.pw, 5, 190 + i * 16, 260);
  S.after(190, () => {
    S.flash(0.16, 160); S.shake(3, 180);
    st.paint(260, (p, t) => { const R = 15 * Math.sin(Math.PI * Math.min(1, t * 1.2)), w = 1 - t; p.add(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, l = i % 2 ? R * 2.6 : R; p.lens(x1, k.by - 6, x1 + Math.cos(a) * l, k.by - 6 + Math.sin(a) * l, 2 * w, 0xffffff, w, 0.15); } });
    for (let i = 0; i < 5; i++) shed(ctx, S.el, x0 + (x1 - x0) * rnd(0.2, 0.9), y, rnd(-2.6, -0.5), S.s, 0.9, k.y, S.owner);
  });
}

const MELEE: Partial<Record<SkillForm, (S: Scene, c: Melee) => void>> = {
  tornado(S, c) {
    const { ctx, k, h, st, f } = S, R = Math.min(130, c.range) * 0.8, H = 150 * S.pw, life = 760;
    for (let j = 0; j < 4; j++) S.after(j * 70, () => { const q = S.body(); swing(ctx, S.s, S.el, { at: S.body, r: R * 0.95, from: -Math.PI, to: Math.PI * 0.95, ms: 90, facing: j % 2 ? -f as 1 | -1 : f, squash: 0.3, thick: R * 0.32, floor: k.y }, S.owner); if (j === 0) dust(ctx, q.x, k.y, 8, R, { owner: S.owner }); });
    // the funnel: bands of cut air stacked from the floor up, half of each behind the body
    for (const side of ['behind', 'front'] as const) st.paint(life, (p, t, age) => {
      const q = S.body(), g = easeOut(t * 2.2), w = fade(t, 0.6), n = 13;
      if (side === 'behind') { p.paint(); for (let i = 0; i < 7; i++) p.blob(q.x + Math.sin(age * 0.008 + i * 0.5) * i * 1.4, k.y - H * g * (i / 7) - 8, R * (0.34 + i * 0.12), 19, h.body, 0.34 * w); p.add().blob(q.x, k.y - H * g * 0.5, R * 0.6, H * 0.6, h.main, 0.22 * w); }
      for (let i = 0; i < n; i++) {
        const v = i / (n - 1), r = R * (0.32 + 0.75 * v * v + 0.1 * Math.sin(age * 0.01 + i)) * (0.7 + 0.3 * g), y = k.y - 4 - H * v * g, sway = Math.sin(age * 0.008 + v * 3) * 9 * v, a0 = age * 0.021 * f + i * 2.2, taper = (u: number): number => Math.sqrt(u) * Math.min(1, (1 - u) * 6);
        const path = (u: number, z: Pt): void => { const a = a0 + u * 4.4 * f; z.x = q.x + sway + Math.cos(a) * r; z.y = y + Math.sin(a) * r * 0.24; };
        const vis = (u: number): number => { const s = Math.sin(a0 + u * 4.4 * f); return s > 0 === (side === 'front') ? u * w * Math.min(1, Math.abs(s) * 5) : 0; };
        p.paint().ribbon(24, path, (u) => 9 * taper(u), (u) => 0.75 * vis(u), h.body, h.main); p.add().ribbon(24, path, (u) => 6.5 * taper(u), (u) => 0.9 * vis(u), h.main, h.glow); p.ribbon(24, path, (u) => 1.8 * taper(u), vis, h.glow, 0xffffff);
      }
    }, side);
    S.debris(k.x, k.y, 9, 420, 110); S.shake(2.5, 420);
    for (let i = 0; i < 6; i++) S.after(i * 90, () => { const q = S.body(); shed(ctx, S.el === 'none' ? 'wind' : S.el, q.x + rnd(-R, R) * 0.7, k.y - rnd(20, H), -Math.PI / 2, S.s, 1, k.y, S.owner); });
  },

  flurry(S, c) {
    const { ctx, k, f } = S, n = Math.min(18, c.hits * 2 + 3), R = Math.min(170, c.range);
    for (let i = 0; i < n; i++) S.after(i * 34, () => {
      const q = S.body(), u = rnd(0.35, 1);
      S.mark(q.x + f * R * u, q.y + rnd(-26, 20), (i % 2 ? 1 : -1) * rnd(0.15, 1.25), rnd(58, 104) * S.pw, rnd(3.6, 6.2), 0, 210);
      if (i % 3 === 0) shed(ctx, S.el, q.x + f * R * u, q.y, (f > 0 ? 0 : Math.PI) + rnd(-1, 1), S.s, 0.8, k.y, S.owner);
    });
    S.after(n * 34, () => { const q = S.body(), x = q.x + f * R * 0.66; S.mark(x, q.y - 2, -0.35 * f, R * 1.5, 10, 0, 340); impactFx(ctx, S.impact, x, q.y, S.s, S.s.skin, { owner: S.owner, power: 0.8, ground: k.y }); S.shake(3, 180); });
  },

  greatcut(S, c) {
    const { ctx, k, f, h, st } = S, R = Math.min(230, c.range), tx = k.x + f * R * 0.62;
    // the stroke falls from far above the head
    swing(ctx, S.s, S.el, { at: () => { const q = S.body(); return { x: q.x + f * 4, y: q.y - 6 }; }, r: R * 0.86, from: -2.5, to: 0.75, ms: 120, facing: f, squash: 1, thick: R * 0.34, hang: 260, floor: k.y }, S.owner);
    S.after(85, () => {
      st.paint(420, (p, t) => { // and the air stays open where it passed
        const w = 1 - t, H = 230 * S.pw, a = 1 - easeIn(t); p.paint().lens(tx - f * 12, k.y - H, tx, k.y + 3, 15 * a, h.body, 0.85 * w, 0.75); p.add().lens(tx - f * 12, k.y - H, tx, k.y + 3, 13 * a, h.main, 0.9 * w, 0.75); p.lens(tx - f * 12, k.y - H, tx, k.y + 3, 6 * a, h.glow, w, 0.75); p.lens(tx - f * 12, k.y - H, tx, k.y + 3, 2.2 * a, 0xffffff, w, 0.75);
        p.blob(tx, k.y, R * 0.5 * easeOut(t * 2), 9, h.main, 0.7 * w);
      });
      crack(S, k.x + f * 24, k.y, f * R * 1.15, 900);
      for (let i = 0; i < 5; i++) eruption(ctx, S.solid, k.x + f * R * (0.3 + i * 0.2), k.y, (34 + (i === 2 ? 26 : 8)) * S.pw, S.s, { delay: i * 34, power: 0.6, owner: S.owner });
      S.debris(tx, k.y, 9, 380, 170); dust(ctx, tx, k.y, 8, 70, { owner: S.owner }); S.flash(0.18, 180); S.shake(6, 340);
    });
  },

  phantom(S, c) {
    const { ctx, k, f, h, st } = S, R = Math.min(200, c.range), spr = k.caster()?.sprite, big = 2.7 * (0.85 + S.pw * 0.15), life = 900;
    S.shake(3, 300);
    // it comes up out of the ground as a shape of smoke, then steps into the light: the caster, three times over
    st.paint(life, (p, t, age) => {
      const q = S.body(), g = easeOut(t * 3.2), w = fade(t, 0.62), y = k.y, H = 128 * S.pw * g;
      p.paint(); for (let i = 0; i < 5; i++) p.blob(q.x - f * 6 + Math.sin(age * 0.006 + i * 2) * 9, y - H * (0.12 + i * 0.2), 50 - i * 4, 30, h.deep, 0.42 * w);
      p.add().blob(q.x - f * 6, y - H * 0.55, 74, H * 0.62, h.main, 0.34 * w);
      for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1, l = (46 + 26 * Math.sin(age * 0.013 + i * 1.9)) * g; p.lens(q.x - f * 6 + u * 46, y - H * 0.2, q.x - f * 6 + u * 62, y - H * 0.35 - l * (1.7 - Math.abs(u)), 6, i % 2 ? h.main : h.glow, 0.42 * w, 0.25); }
      for (const e of [-1, 1]) { const ex = q.x + f * 6 + e * 7, ey = y - H * 0.9; p.lens(ex - 6, ey - e * f * 1.5, ex + 6, ey + e * f * 1.5, 2.6, h.hot, g * w); }
    }, 'behind');
    if (spr?.texture) for (const [ox, sc, a, tint] of [[-34, 0.86, 0.36, h.main], [34, 0.86, 0.36, h.main], [0, 1, 0.72, h.glow]] as const)
      ctx.p.emit({ frame: spr.frame.name, atlas: spr.texture.key, x: ox - f * 6, y: 3, originY: spr.originY, flipX: f < 0, life, fadeIn: 0.12, fadeOut: 0.35, scale: spr.scaleX * big * sc, alpha: a, tint, blend: 'add', layer: 'behind', owner: S.owner, follow: () => ({ x: S.body().x, y: k.y }) });
    // its blades come down one after another, each from a different arm
    const n = Math.max(3, Math.min(9, c.hits * 3));
    for (let i = 0; i < n; i++) S.after(170 + i * 42, () => {
      const up = i % 3;
      swing(ctx, S.s, S.el, { at: () => { const q = S.body(); return { x: q.x - f * 8, y: k.y - 72 + up * 18 }; }, r: R * (0.78 + (i % 2) * 0.16), from: up === 1 ? 1.2 : -2.4 + up * 0.3, to: up === 1 ? -1.3 : 1.0, ms: 85, facing: f, squash: 0.62 + up * 0.14, rot: (up - 1) * 0.2 * f, thick: R * 0.24, hang: 150, floor: k.y }, S.owner);
    });
    S.after(200 + n * 42, () => { const x = S.body().x + f * R * 0.62; S.mark(x, k.y - 34, 0.75, 170, 9, 0, 360); S.mark(x, k.y - 34, -0.75, 170, 9, 30, 360); S.mark(x, k.y - 34, 0, 210, 10, 60, 380); impactFx(ctx, S.impact, x, k.by, S.s, S.s.skin, { owner: S.owner, power: 1.1, ground: k.y }); S.debris(x, k.y, 6, 320, 130); S.flash(0.2, 200); S.shake(6, 320); });
  },

  bigfist(S, c) {
    const { ctx, k, f, h, st } = S, R = Math.min(230, c.range), size = 3.1 * S.pw, t0 = st.clock, y = k.by - 6;
    const arm = S.el === 'none' ? mix(0xeeb98a, S.s.primary, 0.18) : S.s.primary, reach = (): number => { const u = (st.clock - t0) / 1; return u < 110 ? easeOut(u / 110) : u < 230 ? 1 : 1 - easeIn((u - 230) / 150) * 0.8; };
    st.paint(380, (p, t) => { // the arm stretches out behind it and snaps back
      const q = S.body(), e = q.x + f * (12 + R * reach()), w = fade(t, 0.8);
      const path = (u: number, z: Pt): void => { z.x = q.x + f * 8 + (e - q.x - f * 8) * u; z.y = q.y + (y - q.y) * u; };
      p.paint().ribbon(12, path, (u) => 6 + 9 * u * u, () => w, darken(arm, 0.3), darken(arm, 0.2), 1); p.ribbon(12, path, (u) => 4.6 + 7 * u * u, () => w, arm, lighten(arm, 0.12), 1);
      p.add(); for (let i = -2; i <= 2; i++) p.lens(q.x + f * 20, q.y + i * 9, e, y + i * 14, 2.4 * (1 - t), h.glow, 0.7 * (1 - t), 0.8);
    });
    S.fist(() => ({ x: S.body().x + f * (18 + R * reach()), y }), 370, [size * 0.5, size]);
    S.after(80, () => { S.blow(k.x + f * (R + 14), y, 44 * S.pw, f > 0 ? 0 : Math.PI); dust(ctx, k.x + f * R, k.y, 7, 60, { dir: f, owner: S.owner }); matter(ctx, S.el, k.x + f * R, y, S.s, { power: 0.8, dir: f > 0 ? 0 : Math.PI, ground: k.y, owner: S.owner }); S.shake(5, 240); });
  },

  fistrain(S, c) {
    const { ctx, k, f, h, st } = S, n = Math.min(26, c.hits * 3), R = Math.min(170, c.range);
    for (let i = 0; i < n; i++) S.after(i * 26, () => {
      const q = S.body(), t0 = st.clock, x0 = q.x + f * 10, y0 = q.y + rnd(-5, 5), px = x0 + f * R * rnd(0.55, 0.95), py = q.y + rnd(-34, 26), z = rnd(0.95, 1.5) * S.pw, u = (): number => easeOut((st.clock - t0) / 75);
      S.fist(() => ({ x: x0 + (px - x0) * u(), y: y0 + (py - y0) * u() }), 135, [z * 0.6, z]);
      st.paint(150, (p, t) => { const a = easeOut(t * 2.4), b = easeIn(t), w = 1 - t; p.paint().lens(x0 + (px - x0) * b, y0 + (py - y0) * b, x0 + (px - x0) * a, y0 + (py - y0) * a, 8 * w, h.main, 0.45 * w, 0.85); p.add().lens(x0 + (px - x0) * b, y0 + (py - y0) * b, x0 + (px - x0) * a, y0 + (py - y0) * a, 4.4 * w, h.glow, 0.85 * w, 0.88); });
      if (i % 2 === 0) S.after(60, () => { pop(ctx, px, py, h.main, 8, S.owner); ctx.sparks(px, py, h.glow, 2, 200, { dir: f > 0 ? 0 : Math.PI, spread: 1.2, owner: S.owner }); });
    });
    S.after(n * 26 + 40, () => { const q = S.body(); S.blow(q.x + f * R * 0.9, q.y, 32 * S.pw, f > 0 ? 0 : Math.PI); S.shake(4, 200); }); S.shake(1.6, n * 26);
  },

  uppercut(S, c) {
    const { ctx, k, f, h, st } = S, R = Math.max(50, Math.min(110, c.range)), H = 135 * S.pw, t0 = st.clock, z = 1.9 * S.pw, x = (): number => S.body().x + f * R * 0.55;
    const u = (): number => easeOut((st.clock - t0) / 190);
    swing(ctx, S.s, S.el, { at: S.body, r: R * 1.05, from: 1.7, to: -1.5, ms: 110, facing: f, squash: 1.1, thick: R * 0.5, hang: 170, floor: k.y }, S.owner);
    S.fist(() => ({ x: x(), y: k.y - 14 - H * u() }), 300, [z * 0.6, z]);
    st.paint(460, (p, t) => { // a column torn upward
      const q = x(), a = u(), b = easeIn(Math.max(0, t - 0.2) * 1.2), w = 1 - t, top = k.y - 14 - H * a, bot = k.y - H * b;
      p.paint().lens(q, bot, q, top, 17 * w, h.body, 0.7 * w, 0.75); p.add().lens(q, bot, q, top, 13 * w, h.main, 0.8 * w, 0.8); p.lens(q, bot, q, top, 4 * w, 0xffffff, w, 0.85);
      for (let i = 0; i < 4; i++) { const v = i / 4, r = (12 + 15 * v) * easeOut(t * 2 - v * 0.4); if (r > 0) p.oval(q, k.y - H * a * (0.15 + v * 0.8), r, r * 0.28, 2.6 * w, h.glow, 0.9 * w, 22); }
    });
    S.debris(x(), k.y, 6, 420, 80); dust(ctx, x(), k.y, 6, 34, { owner: S.owner });
    S.after(120, () => { S.blow(x(), k.y - H * 0.75, 30 * S.pw, -Math.PI / 2); matter(ctx, S.el, x(), k.y - H * 0.6, S.s, { power: 0.6, dir: -Math.PI / 2, owner: S.owner }); S.shake(4, 220); });
  },

  slam(S, c) {
    const { ctx, k, f, st, h } = S, R = Math.min(170, c.range);
    st.paint(200, (p, t) => { const q = S.body(), w = 1 - t, a = easeOut(t * 3); p.add(); for (let i = -2; i <= 2; i++) p.lens(q.x + f * (14 + i * 8), k.y - 150 + 40 * t, q.x + f * (18 + i * 9), k.y - 150 + 150 * a, 4 * w, i ? h.main : h.hot, w, 0.85); });
    S.after(70, () => {
      const x = S.body().x + f * 26, y = k.y;
      for (let i = 0; i < 3; i++) S.ring(x, y, R * (0.7 + i * 0.35), 0.22, 6 - i, 480, i ? h.main : h.glow, i * 55, 'ground');
      crack(S, x, y, R, 1100); crack(S, x, y, -R, 1100); groundMark(ctx, S.solid, x, y, 62 * S.pw, S.s, S.owner, 1400);
      for (let i = 0; i < 4; i++) for (const d of [-1, 1]) if (i || d > 0) eruption(ctx, S.solid, x + d * i * R * 0.3, y, (58 - i * 11) * S.pw, S.s, { delay: i * 45, power: 0.6, owner: S.owner });
      S.debris(x, y, 12, 420, 210); dust(ctx, x, y, 10, 90, { owner: S.owner }); S.shake(7, 360); S.flash(0.12, 130);
    });
  },

  kickarc(S, c) {
    const { ctx, k, f, h } = S, R = Math.min(140, c.range), low = (): Pt => { const q = S.body(); return { x: q.x, y: q.y + 6 }; };
    for (let i = 0; i < Math.min(4, c.hits); i++) S.after(i * 95, () => {
      swing(ctx, S.s, S.el, { at: low, r: R * (0.86 + i * 0.07), from: -Math.PI, to: -0.02, ms: 70, facing: f, squash: 0.4, rot: -0.22 * f, thick: R * 0.4, hang: 150, floor: k.y, layer: 'behind' }, S.owner);
      swing(ctx, S.s, S.el, { at: low, r: R * (0.9 + i * 0.07), from: 0, to: Math.PI * 1.1, ms: 80, delay: 40, facing: f, squash: 0.4, rot: -0.22 * f, thick: R * 0.44, hang: 190, floor: k.y }, S.owner);
      swing(ctx, S.s, S.el, { at: low, r: R, from: 1.4, to: -1.2, ms: 85, delay: 25, facing: f, squash: 0.95, thick: R * 0.36, hang: 170, floor: k.y }, S.owner);
      S.after(70, () => { const q = low(), x = q.x + f * R * 0.86; S.blow(x, q.y - 10, 24 * S.pw, f > 0 ? -0.3 : Math.PI + 0.3); shed(ctx, S.el, x, q.y - 8, -0.6, S.s, 1.1, k.y, S.owner); ctx.sparks(x, q.y - 10, h.glow, 5, 260, { owner: S.owner }); });
    });
    dust(ctx, k.x, k.y, 6, 40, { owner: S.owner }); S.shake(3, 220);
  },

  onepunch(S, c) {
    const { ctx, k, f, h, st } = S, R = Math.min(300, c.range * 1.15), y = k.by - 3, dir = f > 0 ? 0 : Math.PI, x0 = k.x + f * 14;
    S.fist(() => ({ x: S.body().x + f * 26, y }), 260, [1.4, 2.1 * S.pw]);
    // everything in front simply leaves
    st.paint(560, (p, t, age) => {
      const g = easeOut(t * 2.4), w = 1 - t * t, L = R * g; p.add();
      p.tri(x0, y, h.hot, 0.85 * w, x0 + f * L, y - 64 * g, h.main, 0, x0 + f * L, y, h.glow, 0.3 * w); p.tri(x0, y, h.hot, 0.85 * w, x0 + f * L, y + 38 * g, h.main, 0, x0 + f * L, y, h.glow, 0.3 * w);
      for (let i = 0; i < 13; i++) { const u = (i / 12) * 2 - 1, a = u * 0.3, s = ((age / 260 + i * 0.37) % 1) * 0.7; p.lens(x0 + f * L * s, y + Math.sin(a) * L * s, x0 + f * L * Math.min(1, s + 0.42), y + Math.sin(a) * L * Math.min(1, s + 0.42), 3.4 * w, i % 3 ? h.glow : 0xffffff, 0.9 * w, 0.7); }
      for (let i = 0; i < 5; i++) { const v = (i + 0.6) / 5, r = (10 + 52 * v) * Math.min(1, g * 1.6 - v * 0.5); if (r > 0) p.oval(x0 + f * R * v * g, y, r * 0.26, r, (5 - i * 0.5) * w, i % 2 ? h.main : h.hot, 0.95 * w, 26); }
    });
    S.flash(0.42, 170, 0xffffff); S.shake(9, 460); crack(S, x0, k.y, f * R * 0.95, 1200);
    for (let i = 0; i < 6; i++) S.after(i * 30, () => { const x = x0 + (f * R * (i + 1)) / 6; dust(ctx, x, k.y, 4, 50, { dir: f, owner: S.owner }); S.debris(x, k.y, 3, 300, 160); });
    S.after(60, () => S.blow(k.x + f * R * 0.45, y, 56 * S.pw, dir));
  },

  orbthrust(S, c) {
    const { ctx, k, f, h, st } = S, r = 21 * S.pw, life = 90 + c.hits * 90 + 160, hand = (): Pt => { const q = S.body(); return { x: q.x + f * 30, y: q.y - 1 }; };
    S.ghosts(k.x, k.x + f * c.lunge * 0.8, 4, 100); dust(ctx, k.x, k.y, 4, 30, { dir: -f, owner: S.owner });
    st.paint(life, (p, t, age) => { const q = hand(), g = backOut(t * 5) * (t > 0.86 ? 1 + (t - 0.86) * 6 : 1), w = fade(t, 0.86); orb(p, h, q.x, q.y, r * g, age, w, S.el); });
    for (let i = 0; i < 6; i++) curl(ctx, hand, r * 2.6, r * 0.9, 5 * f, (i / 6) * TAU, 3, 340, h.main, h.hot, { delay: i * 55, squash: 0.9, len: 0.4 });
    if (S.el === 'lightning') for (let i = 0; i < 7; i++) S.after(i * 45, () => { const q = hand(), a = rnd(0, TAU); liveBolt(ctx, q.x, q.y, q.x + Math.cos(a) * r * 2.6, q.y + Math.sin(a) * r * 2.3, h.glow, 120, 1.2, { forks: 1 }); });
    S.after(life - 130, () => { const q = hand(), x = q.x + f * 14, y = q.y; S.blow(x, y, 46 * S.pw, f > 0 ? 0 : Math.PI); for (let i = 0; i < 5; i++) curl(ctx, () => ({ x, y }), 8, 64 * S.pw, 4 * f, (i / 5) * TAU, 4, 380, h.main, h.hot, { len: 0.5 }); matter(ctx, S.el, x, y, S.s, { power: 0.9, dir: f > 0 ? 0 : Math.PI, ground: k.y, owner: S.owner }); S.debris(x, k.y, 5, 300, 140); S.flash(0.12, 120); S.shake(5, 260); });
  },

  roar(S, c) {
    const { ctx, k, f, h, st } = S, R = Math.min(230, c.range * 1.1), mouth = (): Pt => { const q = S.body(); return { x: q.x + f * 9, y: q.y - 13 }; };
    for (let i = 0; i < 7; i++) st.paint(430, (p, t) => {
      const q = mouth(), r = 14 + R * easeOut(t * 1.1), w = 1 - t, n = (u: number): number => 1 + 0.05 * Math.sin(u * 40 + i * 2);
      const path = (u: number, z: Pt): void => { const a = (u * 2 - 1) * 0.72; z.x = q.x + f * Math.cos(a) * r * n(u); z.y = q.y + Math.sin(a) * r * n(u); }, a = (u: number): number => Math.sin(Math.PI * u) * w;
      p.paint().ribbon(24, path, () => 6 * w + 0.5, (u) => 0.5 * a(u), h.body, h.body); p.add().ribbon(24, path, () => 4 * w + 0.4, (u) => 0.9 * a(u), i % 2 ? h.main : h.glow);
    }, 'front', i * 62);
    dust(ctx, k.x + f * 40, k.y, 8, 90, { dir: f, owner: S.owner }); S.debris(k.x + f * 40, k.y, 5, 220, 120); S.shake(4.5, 480);
  },

  whip(S, c) {
    const { ctx, k, f, h, st } = S, R = Math.min(240, c.range), n = Math.min(4, c.hits);
    for (let i = 0; i < n; i++) {
      const up = i % 2 ? -1 : 1;
      st.paint(300, (p, t) => {
        const q = S.body(), L = R * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)), x0 = q.x + f * 11, y0 = q.y - 4, w = fade(t, 0.8);
        const path = (u: number, z: Pt): void => { z.x = x0 + f * L * u; z.y = y0 + up * (Math.sin(u * 5.6 - t * 9) * 22 * u * (1 - u * 0.5) - Math.sin(u * Math.PI) * 26 * (1 - t)); };
        p.paint().ribbon(34, path, (u) => 4.6 * (1 - u * 0.75), () => w, h.body, h.main, 0.8); p.add().ribbon(34, path, (u) => 4 * (1 - u * 0.6), () => 0.7 * w, h.main, h.glow); p.ribbon(34, path, (u) => 1.2 * (1 - u * 0.4), () => 0.9 * w, h.glow, h.hot, 0.3);
      }, 'front', i * 130);
      S.after(i * 130 + 135, () => { const q = S.body(), x = q.x + f * (R + 6), y = q.y - 4 + rnd(-7, 7); S.blow(x, y, 21 * S.pw, f > 0 ? 0 : Math.PI); S.mark(x, y, up * 0.8, 46, 4); shed(ctx, S.el, x, y, rnd(-1, 0.4), S.s, 1, k.y, S.owner); });
    }
  },

  breath(S, c) {
    const { ctx, k, f, h, st } = S, R = Math.min(250, c.range * 1.1), life = 170 + c.hits * 95, fire = S.el === 'fire' || S.el === 'none', dark = shadowy(S.el), N = 30, seed = rnd(0, 9);
    const outer = fire ? mix(h.main, 0xe03010, 0.4) : dark ? h.deep : h.main, mid = fire ? mix(h.main, 0xff9020, 0.5) : h.main, core = fire ? 0xfff2b0 : h.hot;
    st.paint(life + 220, (p, t, age) => {
      const q = S.body(), x0 = q.x + f * 10, y0 = q.y - 12, open = Math.min(1, age / 120), stop = Math.max(0, age - life) / 220;
      for (const [pass, col, sz, al] of [[0, outer, 1, 0.62], [1, mid, 0.72, 0.6], [2, core, 0.36, 0.75]] as const) {
        if (pass === 0) p.paint(); else p.add();
        for (let i = 0; i < N; i++) {
          const u = (age / 330 + i / N) % 1; // each puff runs the length of the cone, swelling
          if (u > open || u < stop) continue;
          const d = R * u, wob = Math.sin(i * 12.9 + seed), r = (4 + 25 * u) * sz * S.pw;
          p.blob(x0 + f * d, y0 + wob * 21 * u + Math.sin(age * 0.02 + i) * 3 * u + 5 * u, r * 1.35, r, col, al * (1 - u * u * 0.85), 9);
        }
      }
      p.add(); for (let i = 0; i < 7; i++) { const u = (age / 210 + i * 0.29) % 1; if (u < open && u > stop) p.lens(x0 + f * R * u * 0.8, y0 + Math.sin(i * 5) * 17 * u, x0 + f * R * Math.min(1, u * 0.8 + 0.22), y0 + Math.sin(i * 5) * 24 * u, 2.4, core, 0.8 * (1 - u), 0.7); }
      p.blob(x0, y0, 11, 9, core, 0.8 * (1 - stop) * open);
    });
    for (let i = 0; i < c.hits; i++) S.after(90 + i * 90, () => { const x = S.body().x + f * R * rnd(0.45, 1); if (fire) flame(ctx, x, k.y + 1, rnd(20, 40), 7, 520, S.s); else shed(ctx, S.el, x, k.y - 24, rnd(-1.4, 0), S.s, 1.2, k.y, S.owner); });
    S.after(200, () => groundMark(ctx, fire ? 'fire' : S.el, k.x + f * R * 0.6, k.y, 70, S.s, S.owner, 1200)); S.shake(2.4, life);
  },

  spikes(S, c) {
    const { ctx, k, f, h } = S, R = Math.min(270, c.range), n = 8, kind = S.el === 'ice' || S.el === 'water' ? 'ice' : S.el === 'metal' || S.el === 'light' ? 'blade' : 'rock', w = n - 1;
    crack(S, k.x + f * 16, k.y, f * R, 900);
    for (let i = 0; i < n; i++) {
      const x = k.x + f * (28 + (R - 28) * (i / w)), hh = (30 + 50 * Math.sin(Math.PI * Math.min(1, 0.25 + i / n))) * S.pw, d = i * 36;
      if (S.el === 'nature') { vine(ctx, x, k.y, hh * 1.1, f * 0.6, 700, S.s, { delay: d, width: 4 }); vine(ctx, x + 6, k.y, hh * 0.7, -f * 0.5, 640, S.s, { delay: d + 30 }); }
      else if (S.el === 'dark' || S.el === 'void' || S.el === 'fire' || S.el === 'lightning') eruption(ctx, S.el, x, k.y, hh, S.s, { delay: d, power: 0.7, owner: S.owner });
      else jut(ctx, kind, x, k.y, 3, hh, 0.55, 680, S.s, { base: -Math.PI / 2 + f * 0.3, delay: d, width: 9, floor: k.y });
      S.after(d, () => { dust(ctx, x, k.y, 2, 16, { owner: S.owner }); ctx.glow(x, k.y - 10, h.main, 44, 200, { layer: 'behind', owner: S.owner }); if (i % 2) S.debris(x, k.y, 2, 280, 70); });
    }
    S.shake(4, n * 40);
  },
};

/** The floor splits along a jagged line with light at the bottom of it. */
function crack(S: Scene, x: number, y: number, len: number, life: number): void {
  const n = 11, off = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? 0 : rnd(-3.4, 3.4))), h = S.h;
  const path = (g: number) => (u: number, q: Pt): void => { const i = Math.min(n - 1, Math.floor(u * n)), v = u * n - i; q.x = x + len * g * u; q.y = y + 1.5 + off[i] + (off[i + 1] - off[i]) * v; };
  S.st.paint(life, (p, t) => { const g = easeOut(t * 7), w = fade(t, 0.5); p.paint().ribbon(24, path(g), (u) => 4.6 * (1 - u * 0.7), () => 0.9 * w, 0x120c10, 0x120c10, 0.7); p.add().ribbon(24, path(g), (u) => 5 * (1 - u * 0.7), () => 0.9 * w * (1 - t), h.main, h.glow); }, 'ground');
}

/** A raging sphere: dark shell, turning currents, white heart. */
function orb(p: Pen, h: Hues, x: number, y: number, r: number, age: number, a: number, el: string): void {
  if (r < 1) return;
  const dark = shadowy(el);
  p.add().blob(x, y, r * 2.1, r * 2.1, h.main, 0.4 * a, 20);
  p.paint().blob(x, y, r * 1.14, r * 1.14, h.body, 0.95 * a, 22); p.blob(x, y, r * 0.98, r * 0.98, dark ? h.deep : h.main, 0.9 * a, 22);
  p.add();
  for (let i = 0; i < 6; i++) { const q = i * 1.05 + age * 0.012 * (i % 2 ? 1 : -1), sq = 0.25 + 0.6 * Math.abs(Math.sin(i * 1.7)), c = Math.cos(i * 0.9), d = Math.sin(i * 0.9);
    p.ribbon(14, (u, z) => { const b = q + u * 2.7, e = Math.cos(b) * r * 0.93, n = Math.sin(b) * r * 0.93 * sq; z.x = x + e * c - n * d; z.y = y + e * d + n * c; }, (u) => r * 0.09 * u + 0.3, (u) => u * a, h.main, h.hot); }
  p.blob(x, y, r * 0.62, r * 0.62, dark ? h.main : h.hot, (dark ? 0.5 : 0.95) * a, 16); if (!dark) p.blob(x, y, r * 0.34, r * 0.34, 0xffffff, a, 12);
  p.oval(x, y, r, r, 1.8, h.glow, 0.9 * a, 28);
}

// ============================================================================ zones
type ZoneForm = (S: Scene, x: number, y: number, r: number, ms: number) => void;

const dome: ZoneForm = (S, x, y, r, ms) => {
  const { ctx, h, st } = S, life = Math.max(620, ms + 260), cy = y - 18, blade = S.el === 'metal' || S.el === 'none' || S.el === 'spirit' || S.el === 'wind' || S.el === 'void';
  for (const side of ['behind', 'front'] as const) st.paint(life, (p, t, age) => {
    const R = r * easeOut(age / 200), w = fade(t, 0.65);
    if (side === 'behind') { p.paint().blob(x, cy, R * 1.05, R * 1.05, h.body, 0.24 * w, 30); p.add().blob(x, cy, R * 1.02, R * 1.02, h.main, 0.26 * w, 30); return; }
    p.add().oval(x, cy, R, R, 3.4, h.main, 0.8 * w, 40); p.oval(x, cy, R * 0.985, R * 0.985, 1.3, h.hot, w, 40);
    for (let i = 1; i < 4; i++) p.oval(x, cy, Math.abs(Math.cos(age * 0.0016 + i * 0.8)) * R, R, 0.9, h.glow, 0.4 * w, 32);
    p.oval(x, y, R, R * 0.2, 2.6, h.glow, 0.8 * w, 34);
    const a = -2.2 + age * 0.0006; p.ribbon(12, (u, z) => { const b = a + u * 0.9; z.x = x + Math.cos(b) * R * 0.88; z.y = cy + Math.sin(b) * R * 0.88; }, (u) => 4 * Math.sin(Math.PI * u), () => 0.8 * w, 0xffffff);
  }, side);
  if (blade) for (let i = 0; i < 9; i++) S.mark(x + rnd(-r, r) * 0.7, cy + rnd(-r, r * 0.3) * 0.6, rnd(-1.3, 1.3), rnd(60, 120), 4.6, 170 + i * 32, 230);
  else { for (let i = 0; i < 7; i++) S.after(130 + i * 40, () => matter(ctx, S.el, x + rnd(-r, r) * 0.75, y - rnd(6, 50), S.s, { power: 0.5, ground: y, owner: S.owner })); for (let i = 0; i < 5; i++) eruption(ctx, S.el, x + (i / 2 - 1) * r * 0.75, y, 56 * S.pw, S.s, { delay: 150 + Math.abs(i - 2) * 45, power: 0.55, owner: S.owner }); }
  groundMark(ctx, S.el, x, y, Math.min(100, r * 0.8), S.s, S.owner, 1100); S.shake(3.5, 320);
};

const skybolt: ZoneForm = (S, x, y, r) => {
  const { ctx, h, st, el } = S, H = 330;
  st.paint(170, (p, t) => { p.add().oval(x, y, r * (1.1 - t * 0.7), r * 0.24 * (1.1 - t * 0.7), 2.4, h.glow, 0.5 + t * 0.5, 30); p.blob(x, y - H, 110 * easeOut(t * 2), 24, h.main, 0.7); }, 'ground');
  S.after(110, () => {
    if (el === 'lightning') { liveBolt(ctx, x + rnd(-36, 36), y - H, x, y, h.hot, 330, 4.2 * S.pw, { forks: 4, jag: 1.1 }); for (let i = 0; i < 3; i++) liveBolt(ctx, x + rnd(-80, 80), y - H, x + rnd(-r, r) * 0.6, y, h.glow, 260, 1.8, { delay: i * 45, forks: 3, jag: 1.3 }); }
    else for (let i = 0; i < 5; i++) skyfall(ctx, el, x + rnd(-r, r) * 0.7, y, S.s, { delay: i * 40, f: S.f, owner: S.owner, scale: 1.2 });
    st.paint(400, (p, t) => { const w = 1 - t, g = 1 - easeIn(t), W = 21 * S.pw * g; p.paint().lens(x, y - H * 1.15, x, y + 34, W * 1.5, h.body, 0.55 * w, 0.8); p.add().lens(x, y - H * 1.15, x, y + 34, W * 1.8, h.main, 0.75 * w, 0.8); p.lens(x, y - H * 1.15, x, y + 34, W * 0.7, h.hot, w, 0.8); p.lens(x, y - H * 1.15, x, y + 34, W * 0.28, 0xffffff, w, 0.8); p.blob(x, y, r * easeOut(t * 2), 15, h.glow, 0.95 * w); });
    for (let i = 0; i < 3; i++) S.ring(x, y, r * (0.8 + i * 0.4), 0.22, 5 - i, 460, i ? h.main : h.hot, i * 50, 'ground');
    impactFx(ctx, S.s.skin?.impact ?? 'pillar', x, y - 12, S.s, S.s.skin, { owner: S.owner, power: 1, ground: y }); groundMark(ctx, el, x, y, Math.min(80, r), S.s, S.owner, 1400); S.debris(x, y, 8, 380, 170); S.flash(0.24, 150); S.shake(6, 300);
  });
};

const meteor: ZoneForm = (S, x, y, r, ms) => {
  const { ctx, h, st, f } = S, n = Math.max(2, Math.min(4, Math.round(ms / 300))), fire = S.el === 'fire' || S.el === 'none' || S.el === 'earth', rock = fire ? 0x4a3228 : h.deep;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1, R = (last ? 27 : 17) * S.pw, tx = x + (last ? 0 : (i % 2 ? 1 : -1) * r * rnd(0.3, 0.65)), dly = i * 230, fall = 300, sx = tx - f * 190, sy = y - 320, bumps = Array.from({ length: 9 }, () => rnd(0.8, 1.15));
    st.paint(fall, (p, t) => { p.add().oval(tx, y, r * 0.55 * (1.2 - t * 0.6), r * 0.13 * (1.2 - t * 0.6), 2, h.main, t, 26); }, 'ground', dly);
    st.paint(fall, (p, t, age) => {
      const u = t * t * 0.5 + t * 0.5, cx = sx + (tx - sx) * u, cy = sy + (y - R * 0.6 - sy) * u, tail = 130;
      const path = (v: number, q: Pt): void => { q.x = cx - f * tail * 0.51 * (1 - v) + Math.sin(age * 0.05 + v * 9) * 5 * (1 - v); q.y = cy - tail * 0.86 * (1 - v); };
      p.paint().ribbon(14, path, (v) => R * 1.3 * v + 1, (v) => 0.75 * v, fire ? 0xd02a08 : h.body, h.main); p.add().ribbon(14, path, (v) => R * v, (v) => 0.95 * v, h.main, fire ? 0xffd060 : h.glow); p.ribbon(14, path, (v) => R * 0.45 * v, (v) => v, h.glow, 0xffffff);
      p.blob(cx, cy, R * 2.2, R * 2.2, h.main, 0.55);
      const poly: number[] = []; for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU + age * 0.007 * f; poly.push(cx + Math.cos(a) * R * bumps[j], cy + Math.sin(a) * R * bumps[j]); }
      p.paint().poly(poly, rock, 1); p.poly(poly.map((v, j) => (j % 2 ? cy + (v - cy) * 0.6 + R * 0.16 : cx + (v - cx) * 0.6 + f * R * 0.12)), lighten(rock, 0.2), 1); p.add().blob(cx + f * R * 0.5, cy + R * 0.5, R * 0.8, R * 0.8, h.hot, 0.75, 12);
    }, 'front', dly);
    S.after(dly + fall, () => {
      for (let j = 0; j < 3; j++) eruption(ctx, fire ? 'fire' : S.el, tx + (j - 1) * R * 1.4, y, R * (j === 1 ? 3 : 2), S.s, { power: 0.8, owner: S.owner });
      S.ring(tx, y, R * 4, 0.24, 6, 440, h.hot, 0, 'ground'); S.blow(tx, y - 6, R * 1.5, -Math.PI / 2); groundMark(ctx, fire ? 'fire' : S.el, tx, y, R * 2, S.s, S.owner, 1500);
      S.debris(tx, y, last ? 11 : 5, 420, 220); dust(ctx, tx, y, 6, R * 2.4, { owner: S.owner }); if (last) S.flash(0.24, 170); S.shake(last ? 8 : 4, last ? 380 : 180);
    });
  }
};

const grasp: ZoneForm = (S, x, y, r, ms) => {
  const { ctx, h, st, el } = S, life = Math.max(760, ms + 240), sand = el === 'earth', H = Math.min(110, r * 1.25) * S.pw, W = r * 0.72;
  groundMark(ctx, S.solid, x, y, r * 0.8, S.s, S.owner, 1200); dust(ctx, x, y, 6, r * 0.7, { owner: S.owner });
  if (el === 'nature') for (let i = 0; i < 6; i++) vine(ctx, x + (i / 2.5 - 1) * W, y, H * rnd(0.8, 1.15), (i < 3 ? 1 : -1) * rnd(0.5, 0.9), life, S.s, { delay: i * 26, width: 5 });
  else st.paint(life, (p, t, age) => { // five fingers out of the ground, and the fist they make
    const up = easeOut(age / 190), shut = easeOut(Math.max(0, age - 190) / 190), w = fade(t, 0.72);
    for (let i = 0; i < 5; i++) {
      const s = i / 2 - 1, bx = x + s * W * (1 - 0.35 * shut), tipX = x + s * W * (1.35 - 1.3 * shut), tipY = y - H * up * (1 - 0.42 * shut) * (1 - Math.abs(s) * 0.18), kx = bx + s * 16 * (1 - shut) + Math.sin(age * 0.02 + i) * 1.5, ky = y - H * up * (0.78 - Math.abs(s) * 0.12);
      const path = (u: number, q: Pt): void => { const v = 1 - u; q.x = v * v * bx + 2 * v * u * kx * 1 + u * u * tipX; q.y = v * v * (y + 3) + 2 * v * u * (ky - H * 0.3 * up) + u * u * tipY; }, wd = (u: number): number => (9.5 - 5 * u + 2 * Math.sin(u * 9)) * S.pw;
      p.paint().ribbon(16, path, (u) => wd(u) + 1.6, () => w, h.deep, h.body, 1); p.ribbon(16, path, wd, () => w, sand ? h.main : h.body, sand ? h.glow : h.main, 0.8); p.add().ribbon(16, path, (u) => wd(u) * 0.35, () => 0.7 * w, h.main, h.glow);
    }
    p.add().blob(x, y - H * 0.42, 30 * shut, 34 * shut, h.main, 0.5 * w * shut);
  });
  S.after(330, () => { S.blow(x, y - H * 0.42, 30 * S.pw, -Math.PI / 2); matter(ctx, S.solid, x, y - H * 0.4, S.s, { power: 0.8, ground: y, owner: S.owner }); S.debris(x, y, 5, 260, 110, sand ? S.s.primary : undefined); S.shake(4, 220); });
};

const vortex: ZoneForm = (S, x, y, r, ms) => {
  const { ctx, h, st } = S, life = ms + 260, cy = y - 38, R = 25 * S.pw;
  st.paint(life, (p, t, age) => {
    const g = backOut(age / 260), w = fade(t, 0.82), q = R * g * (1 + 0.05 * Math.sin(age * 0.03));
    p.paint().blob(x, cy, r * g, r * 0.8 * g, h.deep, 0.42 * w, 26);
    p.add();
    for (let i = 0; i < 7; i++) { // spirals of torn light, always falling inward
      const a0 = (i / 7) * TAU + age * 0.006, al = 0.85 * w; p.ribbon(24, (u, z) => { const b = a0 + u * 4.4, d = r * g * (1 - u) ** 1.4 + q * 0.95; z.x = x + Math.cos(b) * d; z.y = cy + Math.sin(b) * d * 0.62; }, (u) => 0.6 + 3.8 * u, (u) => al * u, h.main, h.hot);
    }
    p.blob(x, cy, q * 2.1, q * 2.1, h.main, 0.7 * w, 22); p.paint().blob(x, cy, q * 1.5, q * 1.5, 0x05030a, w, 24); p.blob(x, cy, q * 1.1, q * 1.1, 0x05030a, w, 24);
    p.add().oval(x, cy, q * 1.12, q * 1.12, 2.6, h.hot, w, 30); p.oval(x, cy, q * 2.2, q * 0.42, 2.8, h.glow, 0.95 * w, 34);
  });
  for (let i = 0; i < Math.round(ms / 110); i++) S.after(i * 110, () => { const a = rnd(0, TAU), t0 = st.clock, d = r * 1.1, dur = 380; ctx.p.emit({ frame: 'chip', atlas: 'px', x: 0, y: 0, vrot: 12, life: dur, scale: [2, 0.4], tint: pick([0x8a7a5a, h.main, h.glow]), owner: S.owner, follow: () => { const u = Math.min(1, (st.clock - t0) / dur), e = d * (1 - u * u), b = a + u * 3; return { x: x + Math.cos(b) * e, y: cy + Math.sin(b) * e * 0.62 }; } }); });
  S.after(ms, () => { S.blow(x, cy, 46 * S.pw, -Math.PI / 2); matter(ctx, S.el, x, cy, S.s, { power: 0.9, ground: y, owner: S.owner }); S.flash(0.12, 120); S.shake(5, 240); }); S.shake(1.6, ms);
};

const timestop: ZoneForm = (S, x, y, r, ms) => {
  const { h, st } = S, cy = y - 34, life = Math.min(2600, ms + 300);
  S.flash(0.3, 220, 0xffffff); S.shake(3, 260);
  st.paint(life, (p, t, age) => {
    const R = r * easeOut(age / 260), w = fade(t, 0.85);
    p.paint().blob(x, cy, R * 1.5, R * 1.3, 0x2a2a3a, 0.45 * w, 30); // colour drains out of the place
    p.add().oval(x, cy, R, R * 0.82, 3, h.glow, 0.7 * w, 40);
    const C = 62 * S.pw * backOut(age / 320), tick = Math.floor(age / 260) * 0.52;
    p.oval(x, cy - 8, C, C, 2.6, h.main, 0.95 * w, 40); p.oval(x, cy - 8, C * 0.88, C * 0.88, 1, h.glow, 0.8 * w, 36);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, i0 = i % 3 ? 0.8 : 0.7; p.lens(x + Math.cos(a) * C * i0, cy - 8 + Math.sin(a) * C * i0, x + Math.cos(a) * C * 0.9, cy - 8 + Math.sin(a) * C * 0.9, i % 3 ? 1.4 : 2.6, h.hot, w); }
    for (const [a, l, q] of [[-Math.PI / 2 + tick, 0.72, 2.8], [-Math.PI / 2 + tick / 12 + 0.9, 0.46, 3.8]] as const) p.lens(x, cy - 8, x + Math.cos(a) * C * l, cy - 8 + Math.sin(a) * C * l, q, 0xffffff, w, 0.2);
  }, 'behind');
  for (let i = 0; i < 2; i++) S.ring(x, cy, r * (1.2 + i * 0.3), 0.82, 6, 520, i ? h.main : 0xffffff, i * 90);
};

function aura(S: Scene, become: boolean): void {
  const { ctx, k, h, st } = S, life = become ? 1500 : 1150, H = (become ? 118 : 88) * S.pw;
  gather(ctx, S.el, S.body, 80, 200, S.s, 1.2);
  for (const side of ['behind', 'front'] as const) st.paint(life, (p, t, age) => {
    const q = S.body(), g = easeOut(t * 4), w = fade(t, 0.6), n = side === 'behind' ? 13 : 6;
    if (side === 'behind') p.add().blob(q.x, q.y - 14, 54 * g, H * 0.8 * g, h.main, 0.34 * w, 22);
    for (let i = 0; i < n; i++) { // tongues that stand up and flicker like hair in a gale
      const u = (i / (n - 1)) * 2 - 1, l = H * (1.05 - u * u * 0.7) * (0.8 + 0.3 * Math.sin(age * 0.024 + i * 2.3)) * g, x = q.x + u * 27, y = k.y + 2, lean = u * 13 + Math.sin(age * 0.018 + i) * 4;
      const path = (v: number, z: Pt): void => { z.x = x + lean * v * v + Math.sin(v * 5 - age * 0.02 + i) * 3 * v; z.y = y - l * v; }, a = side === 'behind' ? 0.8 : 0.17;
      p.paint().ribbon(9, path, (v) => 9 * (1 - v) + 0.5, (v) => a * 0.6 * w * (1 - v * 0.4), h.main, h.main); p.add().ribbon(9, path, (v) => 6.5 * (1 - v) + 0.3, (v) => a * w * (1 - v * 0.3), h.main, h.glow);
    }
  }, side);
  for (let i = 0; i < 12; i++) ctx.p.emit({ frame: 'chip', atlas: 'px', x: k.x + rnd(-52, 52), y: k.y - 1, vy: -rnd(40, 110), ay: -30, vrot: rnd(-5, 5), life: rnd(700, 1100), delay: rnd(0, 450), scale: rnd(1, 2), tint: pick([0x8a7a5a, 0x6a5a40, h.main]), owner: S.owner });
  for (let i = 0; i < (S.el === 'lightning' || S.el === 'light' ? 9 : 3); i++) S.after(120 + i * 95, () => { const q = S.body(), a = rnd(-2.6, -0.5); liveBolt(ctx, q.x + rnd(-16, 16), q.y + 14, q.x + Math.cos(a) * 46, q.y + Math.sin(a) * 52, h.hot, 130, 1.1, { forks: 1 }); });
  for (let i = 0; i < 3; i++) S.ring(k.x, k.y, 90 + i * 34, 0.22, 5, 520, i ? h.main : h.hot, i * 120, 'ground');
  crack(S, k.x, k.y, 60, 1000); crack(S, k.x, k.y, -60, 1000); dust(ctx, k.x, k.y, 8, 70, { owner: S.owner }); S.flash(0.16, 200); S.shake(become ? 6 : 4, 520);
}

// ============================================================================ in flight
/** What leaves the hand. */
function launch(S: Scene, form: SkillForm, c: Extract<EffectComponent, { type: 'projectile' }>): void {
  const { ctx, k, f, h, st } = S, x = k.bx + f * 16, y = k.by - 2, dir = Math.atan2(k.aimY - k.by, k.aimX - k.x);
  switch (form) {
    case 'flyslash':
      for (let i = 0; i < Math.min(3, c.count); i++) swing(ctx, S.s, S.el, { at: S.body, r: 54 * S.pw, from: i % 2 ? 1.5 : -2.3, to: i % 2 ? -1.6 : 1.1, ms: 85, delay: i * 40, facing: f, thick: 24, hang: 140, floor: k.y }, S.owner);
      dust(ctx, k.x + f * 10, k.y, 4, 30, { dir: f, owner: S.owner }); break;
    case 'gunfire':
      for (let i = 0; i < Math.min(8, c.count); i++) {
        st.paint(95, (p, t) => { const q = S.body(), gx = q.x + f * 17, gy = q.y - 3, w = 1 - t; p.add(); for (let j = 0; j < 7; j++) { const a = dir + (j - 3) * 0.36, l = (j === 3 ? 34 : j % 2 ? 11 : 18) * S.pw; p.lens(gx, gy, gx + Math.cos(a) * l, gy + Math.sin(a) * l, 4.4 * w, j === 3 ? 0xffffff : 0xffc850, w, 0.35); } p.blob(gx, gy, 10, 10, 0xfff0b0, w); }, 'front', i * 45);
        st.chunk({ frame: 'chip', x: k.bx + f * 8, y: y - 2, vx: -f * rnd(40, 110), vy: rnd(-190, -110), floor: k.y, life: 700, scale: 0.9, tint: 0xe8b84a, delay: i * 45 });
      }
      ctx.p.emit({ frame: 'smoke0', x: x + f * 10, y, vy: -18, life: 420, scale: [0.1, 0.3], alpha: [0.5, 0], tint: 0xc8c0b8, owner: S.owner }); break;
    case 'wave': st.paint(420, (p, t) => { const w = 1 - t; p.add().oval(k.x, k.y, 78 * easeOut(t * 1.5), 15 * easeOut(t * 1.5), 4 * w, h.glow, w, 30); }, 'ground'); for (let i = 0; i < 4; i++) eruption(ctx, S.el, k.x + f * (12 + i * 10), k.y, 30 + i * 9, S.s, { delay: i * 22, power: 0.4, owner: S.owner }); break;
    case 'dragon': swing(ctx, S.s, S.el, { at: S.body, r: 62 * S.pw, from: 1.7, to: -1.4, ms: 110, facing: f, thick: 30, hang: 190, floor: k.y }, S.owner); for (let i = 0; i < 4; i++) curl(ctx, () => ({ x, y }), 6, 52, 4 * f, (i / 4) * TAU, 4, 380, h.main, h.hot, { len: 0.5 }); S.shake(3, 260); break;
    case 'megaball': S.blow(x + f * 14, y - 8, 32 * S.pw, dir); S.ring(k.x, k.y, 80, 0.22, 5, 420, h.glow, 0, 'ground'); dust(ctx, k.x, k.y, 6, 50, { owner: S.owner }); S.shake(4, 260); break;
    default: S.blow(x, y, 20 * S.pw, dir); break;
  }
}

/** One projectile seen by its form: position now, heading, age, the floor below. */
export interface Flight { x: number; y: number; dir: number; age: number; size: number; floor: number; seed: number }

/** Draw one frame of a flying form. */
export function flyForm(form: SkillForm, p: Pen, s: SkinnedStyle, el: string, v: Flight): void {
  const h = hues(s, el), { x, y, age } = v, c = Math.cos(v.dir), d = Math.sin(v.dir), born = Math.min(1, age / 90), f = c < 0 ? -1 : 1;
  switch (form) {
    case 'flyslash': {
      const H = 25 * v.size * (0.55 + 0.45 * easeOut(age / 160)), B = H * 0.62;
      const arc = (lag: number, tall: number) => (u: number, q: Pt): void => { const a = u * 2 - 1, e = B * 0.45 - B * a * a - lag, n = a * H * tall; q.x = x + c * e - d * n; q.y = y + d * e + c * n; }, belly = (w: number) => (u: number): number => w * Math.sin(Math.PI * u) + 0.2;
      for (let i = 4; i > 0; i--) p.add().ribbon(16, arc(i * 11, 1 - i * 0.07), belly(6), () => 0.17 * (5 - i) * 0.55 * born, h.main); // what it leaves in the air
      p.paint().ribbon(18, arc(5, 1), belly(H * 0.27), () => 0.95 * born, h.body, h.body, 0.4); p.add().ribbon(18, arc(6, 0.94), belly(H * 0.3), () => 0.75 * born, h.main); p.ribbon(18, arc(1.5, 1), belly(H * 0.12), () => born, h.glow, h.glow, 0.3); p.ribbon(18, arc(0, 1), belly(H * 0.045 + 0.6), () => born, 0xffffff, 0xffffff, 0.6);
      for (let i = 0; i < 5; i++) { const n = (i / 2 - 1) * H * 0.8, e = -B * 0.7 - ((age * 0.09 + i * 17) % 34), l = 26; p.lens(x + c * e - d * n, y + d * e + c * n, x + c * (e - l) - d * n, y + d * (e - l) + c * n, 1.6, h.glow, 0.6 * born, 0.2); }
      break;
    }
    case 'megaball': {
      const r = 15.5 * v.size * (0.5 + 0.5 * easeOut(age / 220));
      p.add(); for (let i = 0; i < 7; i++) { const n = (i / 3 - 1) * r * 0.9, l = r * (2.4 - Math.abs(i / 3 - 1)) * born; p.lens(x - d * n, y + c * n, x - c * l - d * n, y - d * l + c * n, 4, i % 2 ? h.main : h.glow, 0.6, 0.2); }
      orb(p, h, x, y, r, age, born, el);
      for (let i = 0; i < 3; i++) { const a = v.seed + i * 2.1 + Math.floor(age / 50) * 1.7, b = a + 0.9; p.ribbon(8, (u, q) => { const k = a + (b - a) * u, e = r * (1.05 + 0.26 * Math.abs(Math.sin(u * 13 + age))); q.x = x + Math.cos(k) * e; q.y = y + Math.sin(k) * e; }, () => 1.5, (u) => Math.sin(Math.PI * u), h.hot, h.hot, 0.3); }
      if (v.floor - y < 120) p.blob(x, v.floor, r * 1.5, r * 0.3, h.main, 0.6);
      break;
    }
    case 'disc': {
      const r = 16 * v.size * backOut(age / 130), sq = 0.3, a0 = age * 0.05 * f;
      p.add().blob(x, y, r * 1.6, r * 0.8, h.main, 0.5); for (let i = 1; i < 5; i++) p.oval(x - c * i * 9, y - d * i * 9, r * (1 - i * 0.05), r * sq, 1.6, h.main, 0.4 - i * 0.07, 24);
      p.paint().blob(x, y, r * 1.16, r * sq * 1.25, h.body, 0.9, 24);
      const teeth: Pt = { x: 0, y: 0 }; p.add(); for (let i = 0; i < 14; i++) { const a = a0 + (i / 14) * TAU; teeth.x = x + Math.cos(a) * r; teeth.y = y + Math.sin(a) * r * sq; const b = a - 0.34 * f; p.tri(teeth.x, teeth.y, h.glow, 1, x + Math.cos(b) * r * 1.24, y + Math.sin(b) * r * 1.24 * sq, h.hot, 0.9, x + Math.cos(a - 0.4 * f) * r, y + Math.sin(a - 0.4 * f) * r * sq, h.main, 0.7); }
      p.oval(x, y, r, r * sq, 3.6, h.glow, 1, 30); p.oval(x, y, r * 0.98, r * sq * 0.98, 1.4, 0xffffff, 1, 30); p.oval(x, y, r * 0.5, r * sq * 0.5, 1.6, h.glow, 0.8, 20);
      for (let i = 0; i < 3; i++) { const a = a0 * 1.4 + (i / 3) * TAU; p.lens(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r * sq, 1.6, 0xffffff, 0.9, 0.7); }
      break;
    }
    case 'gunfire': {
      const L = 40 * Math.min(1, age / 40); p.add().lens(x - c * L, y - d * L, x + c * 7, y + d * 7, 3.4, h.main === 0xffffff ? 0xffc850 : h.main, 0.9, 0.9); p.lens(x - c * L * 0.7, y - d * L * 0.7, x + c * 6, y + d * 6, 1.5, 0xffffff, 1, 0.9); p.paint().lens(x - c * 5, y - d * 5, x + c * 6, y + d * 6, 1.6, 0xffe9a8, 1, 0.6);
      break;
    }
    case 'wave': waveAt(p, h, v, el, f, born); break;
    case 'dragon': dragonAt(p, h, v, f, born); break;
    default: break;
  }
}

/** A breaking wave of the element, standing on the floor and curling over. */
function waveAt(p: Pen, h: Hues, v: Flight, el: string, f: number, born: number): void {
  const { x, age } = v, base = v.floor - v.y < 110 ? v.floor + 2 : v.y + 24, H = 38 * v.size * easeOut(age / 260), W = H * 0.95, foam = el === 'water' || el === 'ice' ? 0xf4fcff : h.hot;
  const X = (u: number): number => x + f * u * W;
  const front = (k: number) => (u: number, q: Pt): void => { // up the back, over the crest, down into the curl
    const a = u * 4.1; q.x = u < 0.6 ? X(-1.5 + (u / 0.6) * 1.55 * k) : X(0.05 * k + Math.sin((u - 0.6) * 5.4) * 0.52 * k); q.y = u < 0.6 ? base - H * k * Math.pow(u / 0.6, 1.8) : base - H * k * (0.68 + 0.32 * Math.cos((u - 0.6) * 5.4)) + Math.sin(age * 0.02 + a) * 0.8;
  };
  // body, level by level: a long back rising to the crest, and a hollow face under it
  const o: Pt = { x: 0, y: 0 }, surf = front(1), top = base - H, n = 14;
  const back = (u: number): number => X(-1.5 + (1.3 + 0.2 * u) * Math.pow(1 - u, 1 / 1.8)), face = (u: number): number => X(0.05 - 0.34 * Math.sin(Math.PI * Math.min(1, u * 1.15)) + 0.6 * u * u * u);
  p.paint(); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, y0 = top + H * a, y1 = top + H * b; p.quad(back(a), y0, 0.95 * born, face(a), y0, 0.95 * born, back(b), y1, 0.95 * born, face(b), y1, 0.95 * born, mix(h.main, h.body, a), mix(h.main, h.body, b)); }
  p.ribbon(22, (u, q) => { surf(0.55 + u * 0.45, q); q.x -= f * 2; }, (u) => H * 0.17 * Math.min(1, u * 3) * (1 - u * 0.8), () => 0.95 * born, h.main, h.body, 0.7);
  p.add(); for (let i = 0; i < 5; i++) p.ribbon(14, (u, q) => { const v = 0.06 + u * 0.88, k = 0.06 + i * 0.19; q.x = face(v) + (back(v) - face(v)) * k; q.y = top + H * v; }, () => 1.7, (u) => (0.75 - i * 0.12) * Math.sin(Math.PI * u) * born, h.glow);
  p.ribbon(30, surf, (u) => 1 + 3 * u, (u) => (0.35 + 0.65 * u) * born, h.glow, foam, 0.4);
  p.paint(); for (let i = 0; i < 9; i++) { surf(0.5 + i * 0.055, o); const r = (3 + 3.4 * Math.abs(Math.sin(i * 2.1 + age * 0.012))) * (H / 60); p.blob(o.x + Math.sin(i * 7 + age * 0.02) * 3, o.y + Math.cos(i * 5) * 2, r * 1.4, r * 1.2, foam, 0.95 * born, 9); }
  for (let i = 0; i < 6; i++) p.blob(X(0.12 + i * 0.1) + Math.sin(age * 0.03 + i * 2) * 4, base - 2 - Math.abs(Math.sin(age * 0.015 + i * 1.7)) * 9, 6, 4.4, foam, 0.75 * born, 8);
}

/** A serpent dragon: the body follows the head's own path, the head has jaws, horns and an eye. */
function dragonAt(p: Pen, h: Hues, v: Flight, f: number, born: number): void {
  const { x, y, age, size } = v, L = 165 * Math.min(1, age / 320), R = 7.4 * size, c = Math.cos(v.dir), d = Math.sin(v.dir), dark = darken(h.main, 0.62);
  const body = (u: number, q: Pt): void => { const e = L * (1 - u), n = Math.sin(e * 0.045 + age * 0.011) * 19 * Math.min(1, e / 45); q.x = x - c * e - d * n; q.y = y - d * e + c * n; }, wd = (u: number): number => R * Math.pow(u, 0.65) * 0.95 + 0.6;
  p.add().ribbon(26, body, (u) => wd(u) * 2.6, (u) => 0.4 * u * born, h.main);
  // spines along the back, then scales
  p.paint(); const a: Pt = { x: 0, y: 0 }, b: Pt = { x: 0, y: 0 };
  for (let i = 2; i < 15; i++) { const u = i / 15; body(u, a); body(u + 0.03, b); const tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1, nx = (ty / l) * f, ny = (-tx / l) * f, w = wd(u); p.tri(a.x + nx * w * 0.6, a.y + ny * w * 0.6, h.glow, born, b.x + nx * w * 0.6, b.y + ny * w * 0.6, h.glow, born, a.x + nx * w * 1.9 - (tx / l) * 5, a.y + ny * w * 1.9 - (ty / l) * 5, h.main, born); }
  p.ribbon(30, body, (u) => wd(u) + 1.6, () => born, dark, dark, 1); p.ribbon(30, body, wd, () => born, h.body, h.main, 1); p.add().ribbon(30, body, (u) => wd(u) * 0.45, (u) => 0.75 * u * born, h.main, h.glow);
  p.paint(); for (let i = 3; i < 26; i++) { const u = i / 26; body(u, a); body(u + 0.015, b); const w = wd(u), l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l; p.lens(a.x - nx * w * 0.8, a.y - ny * w * 0.8, a.x + nx * w * 0.8, a.y + ny * w * 0.8, 0.9, dark, 0.65 * born); }
  // head, in its own frame: e along the flight, n toward the ground
  const jaw = 0.16 + 0.17 * Math.sin(age * 0.02), Z = R * 1.5, P = (e: number, n: number): [number, number] => [x + c * e * Z - d * n * f * Z, y + d * e * Z + c * n * f * Z];
  const shape = (pts: readonly (readonly [number, number])[], col: number): void => { const q: number[] = []; for (const [e, n] of pts) q.push(...P(e, n)); p.paint().poly(q, col, born); };
  for (const n of [-0.35, -0.7]) { const [x0, y0] = P(-0.1, n), [x1, y1] = P(-1.9, n * 1.7 - 0.5); p.paint().lens(x0, y0, x1, y1, R * 0.34, dark, born, 0.15); p.lens(x0, y0, x1, y1, R * 0.2, h.glow, born, 0.15); }
  shape([[-0.5, 0.1], [0.3, 0.3], [1.5, 0.45 + jaw], [1.35, 0.72 + jaw], [0.2, 0.85], [-0.5, 0.6]], dark); shape([[-0.4, 0.15], [0.3, 0.36], [1.4, 0.5 + jaw], [1.25, 0.64 + jaw], [0.2, 0.72], [-0.4, 0.5]], h.body);
  shape([[-0.7, -0.62], [0.35, -0.72], [1.1, -0.36], [1.9, -0.3], [2.0, 0.08], [1.6, 0.22], [0.3, 0.28], [-0.7, 0.4]], dark); shape([[-0.6, -0.5], [0.33, -0.58], [1.08, -0.24], [1.8, -0.18], [1.86, 0.03], [1.5, 0.12], [0.3, 0.18], [-0.6, 0.3]], h.main);
  for (let i = 0; i < 4; i++) shape([[0.7 + i * 0.3, 0.14], [0.86 + i * 0.3, 0.14], [0.78 + i * 0.3, 0.44]], 0xffffff);
  for (const n of [-0.1, 0.5]) p.add().ribbon(12, (u, q) => { const e = 1.7 - u * 3.2; [q.x, q.y] = P(e, n + Math.sin(u * 5 - age * 0.012) * 0.42 * u + u * n); }, (u) => 1.7 * (1 - u) + 0.3, () => 0.95 * born, h.glow, h.main);
  const [ex, ey] = P(0.62, -0.32); p.add().blob(ex, ey, R * 0.9, R * 0.9, h.hot, 0.8 * born); p.paint().blob(ex, ey, R * 0.32, R * 0.26, 0xffffff, born, 8);
}

/** True when this projectile is the one the form describes (not a summon's or another skill's shot). */
export const fliesAs = (s: SkinnedStyle, visual: VisualBase, near: boolean): SkillForm | undefined =>
  (near && s.form && s.shot === visual && (FLYING.has(s.form) || s.form === 'megabeam') ? s.form : undefined);
