// ============================================================================
// Living skill icons. Each icon is a tiny looping scene of the attack itself,
// composed from the skill's own data: what it is made of (visual), how it moves
// (motion), its element, colors, particles and rarity. Any forged skill, from any
// name, gets a scene without a hand-made drawing.
//
// `drawSkillScene` is a pure function of time, so the same painter gives the still
// icon (cards, tooltips, drag ghost) and the animated one (hotbar, ceremony).
// ============================================================================
import type { EffectComponent, Element, SkillDef, SkillForm, SkillVisual } from '@fate/shared';
import { drawForm, hasFormArt } from './formArt';
import { drawFilm, hasFilm } from './spellIcon';
import { ELEMENT_COLORS, RARITY_COLORS, skillPrimaryVisual } from './format';
import { darken, glyphSprite, hexToRgb, lighten, mix, rgba } from './icons';

export type SkillArt = Pick<SkillDef, 'components' | 'visual' | 'element' | 'rarity'> & Partial<Pick<SkillDef, 'id' | 'kind'>>;
type G = CanvasRenderingContext2D;

/** Scene units: the icon is always S × S, whatever its size in pixels. */
const S = 20;
const C = S / 2;
const TAU = Math.PI * 2;
/** One loop of the scene, in seconds. */
export const LOOP = 2.4;
/** The moment of the loop that reads best as a still picture. */
const STILL_AT = 0.46;

export type SceneKind = 'flight' | 'arc' | 'wave' | 'spiral' | 'boomerang' | 'zigzag' | 'rain' | 'erupt' | 'orbit' | 'chain' | 'beam' | 'stream' | 'blink' | 'spin'
  | 'swing' | 'field' | 'summon' | 'dash' | 'boost' | 'mend' | 'become' | 'raise';

/** Scenes whose subject leaves the middle of the icon for part of the loop. */
const EMBLEM = new Set<SceneKind>(['flight', 'arc', 'wave', 'zigzag', 'spiral', 'boomerang', 'rain', 'stream', 'blink', 'erupt', 'dash', 'raise']);
const STAT_GLYPH: Record<string, string> = { atk: 'sword', def: 'shield', speed: 'wing', crit: 'star', regen: 'heart', lifesteal: 'drop', mpregen: 'orb', jump: 'feather' };

export interface SceneSpec {
  /** A signature form is drawn as itself instead of the general scene. */
  form?: SkillForm;
  /** An invented attack: the icon plays the attack itself. */
  spell?: string;
  kind: SceneKind; glyph: string; count: number; seed: number;
  /** Seeded variation so two skills of the same kind differ: direction, tempo, tilt. */
  flip: 1 | -1; tempo: number; tilt: number; phase: number;
  primary: string; secondary: string; glow: string; base: string; rarity: string; rank: number;
  element: Element; particle: SkillVisual['particle']; ult: boolean; passive: boolean;
}

function hash(s: string): number {
  let v = 2166136261;
  for (let i = 0; i < s.length; i++) { v ^= s.charCodeAt(i); v = Math.imul(v, 16777619); }
  v ^= v >>> 15; v = Math.imul(v, 2246822507); v ^= v >>> 13;
  return v >>> 0;
}
/** Cheap repeatable noise in 0..1. */
const rnd = (seed: number, i: number): number => { const x = Math.sin((seed % 9973) * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Turn a color's hue and keep it rich: same element, different sky, so neighbours on the hotbar do not blur into one. */
function skyColor(hex: string, turn: number): string {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b);
  const hue = (d < 0.02 ? 235 : hi === r ? ((g - b) / d) * 60 : hi === g ? ((b - r) / d) * 60 + 120 : ((r - g) / d) * 60 + 240) + turn;
  const sat = 0.68, lum = 0.56, amp = sat * Math.min(lum, 1 - lum);
  const ch = (n: number) => { const k = (((n + hue / 30) % 12) + 12) % 12; return Math.round((lum - amp * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0'); };
  return `#${ch(0)}${ch(8)}${ch(4)}`;
}

function kindOf(main: EffectComponent | undefined, motion: SkillVisual['motion']): SceneKind {
  switch (main?.type) {
    case 'projectile':
      if (motion && motion !== 'straight') return motion;
      return main.gravity > 0 ? 'arc' : main.count >= 4 ? 'stream' : 'flight';
    case 'melee': return motion === 'spin' || motion === 'orbit' ? 'spin' : motion === 'erupt' ? 'erupt' : 'swing';
    case 'zone': return motion === 'rain' ? 'rain' : motion === 'erupt' ? 'erupt' : motion === 'orbit' || motion === 'spiral' ? 'orbit' : 'field';
    case 'summon': return main.behavior === 'orbit' ? 'orbit' : 'summon';
    case 'dash': return motion === 'blink' ? 'blink' : 'dash';
    case 'buff': return 'boost';
    case 'heal': return 'mend';
    case 'transform': return 'become';
    case 'terrain': return 'raise';
    default: return 'flight';
  }
}

export function sceneFor(s: SkillArt): SceneSpec {
  // the first component that shows something is the attack; a pure buff shows the stat it lifts
  const main = s.components.find((c) => 'visual' in c && c.visual) ?? s.components[0];
  const spell = s.components.find((c) => c.type === 'spell');
  const seed = hash(s.id ?? `${s.element}|${s.visual.primary}|${JSON.stringify(s.components)}`);
  const el = ELEMENT_COLORS[s.element] ?? s.visual.glow;
  const rank = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].indexOf(s.rarity);
  return {
    ...(spell && hasFilm(spell.spell) ? { spell: spell.spell } : {}),
    ...(hasFormArt(s.visual.form) ? { form: s.visual.form } : {}),
    kind: kindOf(main, s.visual.motion), seed, element: s.element, particle: s.visual.particle,
    glyph: main?.type === 'buff' ? STAT_GLYPH[main.stat] ?? 'star' : skillPrimaryVisual(s),
    count: main && 'count' in main ? Math.max(1, Math.min(5, main.count)) : 1,
    flip: rnd(seed, 1) < 0.35 ? -1 : 1, tempo: 0.88 + rnd(seed, 2) * 0.3, tilt: (rnd(seed, 3) - 0.5) * 0.5, phase: rnd(seed, 4),
    primary: s.visual.primary, secondary: s.visual.secondary, glow: s.visual.glow, base: skyColor(mix(el, s.visual.primary, 0.25), (rnd(seed, 5) - 0.5) * 110), rarity: RARITY_COLORS[s.rarity], rank,
    ult: s.kind === 'ultimate', passive: s.kind === 'passive',
  };
}

// ---- small drawing helpers -------------------------------------------------------
const ease = (t: number) => t * t * (3 - 2 * t);
const bump = (t: number) => Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
const frac = (t: number) => t - Math.floor(t);

function glow(g: G, x: number, y: number, r: number, color: string, a: number): void {
  if (a <= 0.01 || r <= 0) return;
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, rgba(color, a)); f.addColorStop(1, rgba(color, 0));
  g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function sprite(g: G, sp: SceneSpec, x: number, y: number, size: number, rot = 0, a = 1): void {
  if (a <= 0.01 || size <= 0) return;
  const img = glyphSprite(sp.glyph, sp.primary, sp.secondary);
  g.save(); g.globalAlpha *= Math.min(1, a); g.translate(x, y); g.rotate(rot); g.drawImage(img, -size / 2, -size / 2, size, size); g.restore();
}
function ring(g: G, x: number, y: number, rx: number, ry: number, w: number, color: string, a: number): void {
  if (a <= 0.01 || rx <= 0 || ry <= 0) return;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.lineWidth = w; g.strokeStyle = rgba(color, a); g.stroke();
}
function burst(g: G, sp: SceneSpec, x: number, y: number, k: number): void {
  if (k <= 0 || k >= 1) return;
  const a = 1 - k;
  glow(g, x, y, 3 + k * 6, lighten(sp.glow, 0.4), a * 0.9);
  ring(g, x, y, 1.5 + k * 6, 1.5 + k * 6, 1.1 * a, '#ffffff', a * 0.8);
  g.strokeStyle = rgba(lighten(sp.primary, 0.5), a); g.lineWidth = 0.7; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < 7; i++) { const q = (i / 7) * TAU + sp.tilt; const r0 = 2 + k * 4, r1 = r0 + 2.4 * a; g.moveTo(x + Math.cos(q) * r0, y + Math.sin(q) * r0); g.lineTo(x + Math.cos(q) * r1, y + Math.sin(q) * r1); }
  g.stroke();
}

type Path = (t: number) => [number, number];
/** A tapered, glowing trail behind something travelling along `path`. */
function trail(g: G, sp: SceneSpec, path: Path, t: number, len: number, w: number): void {
  const n = 9;
  g.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const k0 = i / n, k1 = (i + 1) / n;
    const [x0, y0] = path(t - len * (1 - k0)), [x1, y1] = path(t - len * (1 - k1));
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
    g.lineWidth = w * k1 * (pass ? 0.42 : 1); g.strokeStyle = rgba(pass ? lighten(sp.secondary, 0.45) : sp.glow, (pass ? 0.85 : 0.42) * k1); g.stroke();
  }
}

// ---- layers -------------------------------------------------------------------
function backdrop(g: G, sp: SceneSpec, t: number): void {
  const f = g.createRadialGradient(C, C * 0.9, 1, C, C, S * 0.72);
  f.addColorStop(0, darken(sp.base, 0.38)); f.addColorStop(0.55, darken(sp.base, 0.68)); f.addColorStop(1, darken(sp.base, 0.86));
  g.fillStyle = f; g.fillRect(0, 0, S, S);
  const lit = lighten(sp.base, 0.25);
  g.save(); g.lineCap = 'round';
  switch (sp.element) {
    case 'light': case 'none': { // turning rays
      g.translate(C, C); g.rotate(t * TAU / 9);
      g.fillStyle = rgba(lit, 0.2);
      for (let i = 0; i < 9; i++) { g.rotate(TAU / 9); g.beginPath(); g.moveTo(0, 0); g.lineTo(16, -1.9); g.lineTo(16, 1.9); g.closePath(); g.fill(); }
      break;
    }
    case 'fire': // tongues licking up from below
      for (let i = 0; i < 6; i++) {
        const x = 1.2 + i * 3.5, hgt = 6 + Math.sin(t * TAU * (1 + (i % 2)) + i * 1.9) * 2 + rnd(sp.seed, i) * 3.5;
        g.fillStyle = rgba(i % 2 ? '#ffb44a' : lit, 0.3);
        g.beginPath(); g.moveTo(x - 2.6, S); g.quadraticCurveTo(x - 1.8, S - hgt * 0.6, x + Math.sin(t * TAU + i) * 1.2, S - hgt); g.quadraticCurveTo(x + 2, S - hgt * 0.5, x + 2.6, S); g.fill();
      }
      break;
    case 'water': case 'ice': // rolling swells
      for (let j = 0; j < 3; j++) {
        g.fillStyle = rgba(j === 2 ? '#ffffff' : lit, j === 2 ? 0.1 : 0.16);
        g.beginPath(); g.moveTo(0, S);
        for (let x = 0; x <= S; x += 1.25) g.lineTo(x, 11 + j * 2.6 + Math.sin((x / S) * TAU * 1.0 + (j % 2 ? -t : t) * TAU + j * 2) * (sp.element === 'ice' ? 0.7 : 1.5));
        g.lineTo(S, S); g.fill();
      }
      break;
    case 'lightning': { // forks that jump a few times per loop
      const beat = Math.floor(t * 7), k = frac(t * 7);
      g.strokeStyle = rgba('#ffffff', 0.55 * (1 - k)); g.lineWidth = 0.6; g.beginPath();
      let x = 2 + rnd(sp.seed, beat) * 16; g.moveTo(x, 0);
      for (let i = 1; i <= 5; i++) { x += (rnd(sp.seed, beat * 7 + i) - 0.5) * 7; g.lineTo(x, i * 4); }
      g.stroke(); break;
    }
    case 'void': case 'dark': // a slow whirlpool
      g.translate(C, C); g.rotate(-t * TAU / 3 * sp.flip); g.lineWidth = 1.5;
      for (let a = 0; a < 3; a++) { g.rotate(TAU / 3); g.strokeStyle = rgba(lit, 0.26); g.beginPath(); for (let r = 1; r < 14; r += 1) { const q = r * 0.24; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.stroke(); }
      break;
    case 'wind': case 'spirit': // streaming gusts
      g.lineWidth = 1;
      for (let i = 0; i < 6; i++) { const y = 2 + i * 3.2, x = frac(t * (1 + (i % 2)) + rnd(sp.seed, i)) * 34 - 12; g.strokeStyle = rgba(lit, 0.28); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 1.6, x + 8, y); g.stroke(); }
      break;
    case 'metal': { // facets with a travelling glint
      g.strokeStyle = rgba(lit, 0.2); g.lineWidth = 0.8;
      for (let i = -3; i < 6; i++) { g.beginPath(); g.moveTo(i * 4, 0); g.lineTo(i * 4 + 12, S); g.stroke(); }
      const x = t * 44 - 12; g.fillStyle = rgba('#ffffff', 0.16); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 4, 0); g.lineTo(x - 6, S); g.lineTo(x - 10, S); g.fill(); break;
    }
    default: // earth, nature: hills
      for (let j = 0; j < 2; j++) { g.fillStyle = rgba(lit, 0.17); g.beginPath(); g.ellipse(j ? 15 : 4 + sp.tilt * 4, S + 1, 11, 7 + j * 2.5 + Math.sin(t * TAU + j * 2) * 0.4, 0, 0, TAU); g.fill(); }
  }
  g.restore();
}

/** The skill's own particles, drifting the way they behave in the world. */
function particles(g: G, sp: SceneSpec, t: number): void {
  const n = 5 + Math.min(5, sp.rank);
  const falls = sp.particle === 'leaves' || sp.particle === 'petals' || sp.particle === 'snow' || sp.particle === 'drops' || sp.particle === 'confetti';
  for (let i = 0; i < n; i++) {
    const k = frac(t * (1 + (i % 2)) + rnd(sp.seed, 20 + i));
    const x = 1.5 + rnd(sp.seed, 40 + i) * 17 + Math.sin(t * TAU + i) * 1.1, y = falls ? k * 24 - 2 : 21 - k * 22;
    const a = bump(k) * 0.9, r = 0.35 + rnd(sp.seed, 60 + i) * 0.55;
    g.fillStyle = rgba(i % 3 ? lighten(sp.glow, 0.35) : '#ffffff', a);
    g.save(); g.translate(x, y);
    switch (sp.particle) {
      case 'leaves': case 'petals': g.rotate(t * TAU + i); g.beginPath(); g.ellipse(0, 0, r * 1.9, r * 0.8, 0, 0, TAU); g.fill(); break;
      case 'bits': case 'confetti': g.rotate(t * TAU + i); g.fillRect(-r, -r, r * 2, r * 1.5); break;
      case 'drops': g.beginPath(); g.ellipse(0, 0, r * 0.55, r * 1.5, 0, 0, TAU); g.fill(); break;
      case 'stars': case 'sparks': g.beginPath(); for (let q = 0; q < 8; q++) { const rr = q % 2 ? r * 0.4 : r * 1.8; g.lineTo(Math.cos((q * TAU) / 8) * rr, Math.sin((q * TAU) / 8) * rr); } g.fill(); break;
      default: g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    }
    g.restore();
  }
}

/** The attack itself. `t` runs 0..1 over one loop. */
function action(g: G, sp: SceneSpec, t: number): void {
  if (sp.form && drawForm(g, sp.form, sp, t, (x, y, size, rot, a) => sprite(g, sp, x, y, size, rot, a))) return;
  const spinning = sp.glyph === 'ball' || sp.glyph === 'shuriken' || sp.glyph === 'coin' || sp.glyph === 'ring' || sp.glyph === 'star' || sp.glyph === 'rock' || sp.glyph === 'peel' || sp.glyph === 'pan';
  const roll = spinning ? t * TAU * 2 : sp.tilt * 0.5;
  /** One thing launched along a path, dying in a burst at its end. */
  const fly = (path: Path, size: number, n = 1, w = 5) => {
    const HIT = 0.82;
    for (let i = n - 1; i >= 0; i--) {
      const p = t / HIT - i * 0.1;
      if (p <= 0) continue;
      const off = (i - (n - 1) / 2) * 3.4;
      const at: Path = (q) => { const [x, y] = path(Math.max(0, q)); return [x + off * 0.7, y + off * 0.7]; };
      if (p < 1) { const [x, y] = at(p); trail(g, sp, at, p, Math.min(0.5, p), w); sprite(g, sp, x, y, size * (0.75 + 0.25 * Math.min(1, p * 4)), roll); }
    }
    const [ex, ey] = path(1); burst(g, sp, ex, ey, (t - HIT) / (1 - HIT));
  };
  // a faint emblem stays put while the attack flies past, so the slot is readable at any instant
  if (EMBLEM.has(sp.kind)) sprite(g, sp, C, C, 14, sp.tilt * 0.5, 0.26);
  const n = Math.min(3, sp.count);
  const size = n > 1 ? 9 : 12.5;
  switch (sp.kind) {
    case 'flight': fly((p) => [1 + p * 14.5, 18 - p * 13], size, n); break;
    case 'arc': fly((p) => [1.5 + p * 15.5, 15 - bump(p) * 9.5 + p * 0.5], size, n); break;
    case 'wave': fly((p) => [1 + p * 16, 11 + Math.sin(p * TAU * 1.25) * 4.6], size * 0.9, n); break;
    case 'zigzag': fly((p) => { const q = p * 4, i = Math.floor(q), f = q - i; const y = i % 2 ? 5 + f * 10 : 15 - f * 10; return [1.5 + p * 15.5, y]; }, size * 0.9, n, 4); break;
    case 'spiral': fly((p) => { const r = 8.4 * (1 - p); const q = p * TAU * 1.7 + 2.4; return [C + Math.cos(q) * r, C + Math.sin(q) * r]; }, size, 1); break;
    case 'boomerang': {
      const path: Path = (p) => [C + Math.cos(p * TAU + 2.4) * 6.2, C + Math.sin(p * TAU + 2.4) * 4.6];
      trail(g, sp, path, t, 0.42, 5); const [x, y] = path(t); sprite(g, sp, x, y, 11, t * TAU * 3); break;
    }
    case 'rain':
      for (let i = 0; i < 4; i++) {
        const k = frac(t * 1 + i * 0.27 + sp.phase), x = 4.4 + ((i * 7.1) % 13), at: Path = (p) => [x + 3 - p * 3, -4 + p * 21];
        if (k < 0.8) { trail(g, sp, at, k / 0.8, 0.3, 3); const [px, py] = at(k / 0.8); sprite(g, sp, px, py, 8, roll + 0.4); } else { ring(g, x, 17.4, (k - 0.8) * 18, (k - 0.8) * 6, 0.7, lighten(sp.glow, 0.5), (1 - k) * 4); }
      }
      break;
    case 'erupt': {
      const k = t < 0.55 ? ease(t / 0.55) : 1, fade = t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1;
      glow(g, C, 18, 9, sp.glow, 0.75 * fade);
      for (const [dx, d, sz] of [[-5, 0.12, 8], [5, 0.2, 8], [0, 0, 13]] as const) { const q = Math.max(0, Math.min(1, k * 1.3 - d)); sprite(g, sp, C + dx * q, 21 - q * (sz > 10 ? 11.5 : 8), sz, dx * 0.06, fade); }
      ring(g, C, 17.5, 3 + k * 7, 1 + k * 1.8, 0.8, lighten(sp.glow, 0.4), (1 - t) * 0.9); break;
    }
    case 'orbit': {
      const m = Math.max(3, Math.min(5, sp.count + 1));
      const items = Array.from({ length: m }, (_, i) => t * TAU + (i / m) * TAU);
      const put = (front: boolean) => { for (const q of items) { const s0 = Math.sin(q); if (s0 > 0 === front) sprite(g, sp, C + Math.cos(q) * 6.6, C + s0 * 3.6, 6.6 + s0 * 1.6, roll, 0.75 + s0 * 0.25); } };
      ring(g, C, C, 6.8, 3.7, 0.7, lighten(sp.glow, 0.3), 0.6); put(false); glow(g, C, C, 7, lighten(sp.glow, 0.35), 0.75 + bump(frac(t * 2)) * 0.25); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(C, C, 1.7 + bump(frac(t * 2)) * 0.5, 0, TAU); g.fill(); put(true); break;
    }
    case 'chain': {
      const pts = [[3.4, 14.6], [9, 5], [12.4, 13.4], [17, 5.4]]; const k = t * 3.6;
      for (let i = 0; i < 3; i++) {
        const q = Math.max(0, Math.min(1, k - i)), a = k > 3 ? Math.max(0, 1 - (k - 3) / 0.6) : 1; if (!q) continue;
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; const beat = Math.floor(t * 18);
        for (let pass = 0; pass < 2; pass++) { g.beginPath(); g.moveTo(ax, ay); for (let j = 1; j <= 4; j++) { const f = (j / 4) * q; g.lineTo(ax + (bx - ax) * f + (j < 4 ? (rnd(beat, i * 5 + j) - 0.5) * 3 : 0), ay + (by - ay) * f + (j < 4 ? (rnd(beat, 40 + i * 5 + j) - 0.5) * 3 : 0)); } g.lineWidth = pass ? 0.8 : 2.6; g.strokeStyle = pass ? rgba('#ffffff', a) : rgba(sp.glow, a * 0.6); g.stroke(); }
      }
      const seg = Math.min(2, Math.floor(k)), f = Math.min(1, k - seg);
      pts.forEach(([x, y], i) => glow(g, x, y, 3.4, lighten(sp.glow, 0.4), k >= i ? 0.8 : 0.25));
      sprite(g, sp, pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * f, pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * f, 10, roll); break;
    }
    case 'beam': {
      const p = 0.62 + 0.38 * Math.sin(t * TAU * 3);
      g.save(); g.translate(C, C); g.rotate(-0.62);
      for (const [w, col, a] of [[7.5, sp.glow, 0.35], [4.6, sp.primary, 0.75], [1.9, '#ffffff', 0.95]] as const) { g.fillStyle = rgba(col, a); const hh = w * (0.78 + p * 0.22); g.fillRect(-7, -hh / 2, 24, hh); }
      g.fillStyle = rgba('#ffffff', 0.8); for (let i = 0; i < 4; i++) { const x = frac(t * 2 + i / 4) * 20 - 6; g.fillRect(x, -0.4 + Math.sin(i * 3 + t * TAU) * 2, 2.4, 0.5); }
      g.restore(); glow(g, 4.6, 14.2, 6, lighten(sp.glow, 0.5), 0.9); sprite(g, sp, 5, 14, 9 + p, sp.glyph === 'beam' ? -0.62 : roll); break;
    }
    case 'stream':
      for (let i = 0; i < 5; i++) { const k = frac(t * 2 + i / 5), at: Path = (p) => [0 + p * 19, 17 - p * 13 + Math.sin(i * 2.3) * 2.6 * p]; trail(g, sp, at, k, 0.22, 2.6); const [x, y] = at(k); sprite(g, sp, x, y, 7.2, roll, bump(k) * 1.6); }
      break;
    case 'blink': {
      const at = t < 0.5 ? [5.6, 13.4] : [14, 7.2], k = frac(t * 2);
      for (let i = 1; i < 4; i++) sprite(g, sp, 5.6 + (8.4 * i) / 4, 13.4 - (6.2 * i) / 4, 8, 0, 0.26 * bump(t));
      ring(g, at[0], at[1], 2 + k * 6, 2 + k * 6, 1 - k * 0.6, lighten(sp.glow, 0.5), 1 - k); glow(g, at[0], at[1], 8, sp.glow, 0.8 * (1 - k * 0.5)); sprite(g, sp, at[0], at[1], 12 * Math.min(1, 0.4 + k * 4), 0, k > 0.86 ? (1 - k) / 0.14 : 1); break;
    }
    case 'spin': {
      const q = t * TAU * 2;
      for (let i = 0; i < 14; i++) { const a0 = q - i * 0.2; g.beginPath(); g.arc(C, C, 7, a0 - 0.22, a0); g.lineWidth = 3.4 * (1 - i / 14); g.strokeStyle = rgba(i < 4 ? lighten(sp.secondary, 0.5) : sp.glow, 0.75 * (1 - i / 14)); g.stroke(); }
      sprite(g, sp, C + Math.cos(q) * 4.6, C + Math.sin(q) * 4.6, 11.5, q + Math.PI / 4); break;
    }
    case 'swing': {
      // wind up, cut through, recover
      const k = t < 0.3 ? -0.12 * ease(t / 0.3) : t < 0.55 ? ease((t - 0.3) / 0.25) : 1;
      const from = -2.5, q = from + k * 3.1, fade = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.3);
      if (t > 0.3) for (let i = 0; i < 12; i++) { const a0 = q - i * 0.17 * Math.max(0, k); g.beginPath(); g.arc(6, 14.5, 10, a0 - 0.2, a0); g.lineWidth = 5 * (1 - i / 12); g.strokeStyle = rgba(i < 3 ? '#ffffff' : i < 7 ? lighten(sp.secondary, 0.3) : sp.glow, 0.9 * fade * (1 - i / 12)); g.stroke(); }
      const rest = t > 0.8 ? ease((t - 0.8) / 0.2) : 0, a = q + (from - q) * rest;
      sprite(g, sp, 6 + Math.cos(a) * 7, 14.5 + Math.sin(a) * 7, 12.5, a + Math.PI / 4); if (t > 0.5) burst(g, sp, 14.6, 12, (t - 0.5) / 0.34); break;
    }
    case 'field': {
      const p = bump(frac(t * 2));
      for (let i = 0; i < 3; i++) { const k = frac(t + i / 3); ring(g, C, 14.8, 2 + k * 7.6, 0.8 + k * 2.6, 0.9, i % 2 ? sp.primary : lighten(sp.glow, 0.4), 1 - k); }
      glow(g, C, 14.5, 9, sp.glow, 0.55 + p * 0.3); g.fillStyle = rgba(lighten(sp.glow, 0.3), 0.14); g.beginPath(); g.moveTo(2.4, 14.8); g.lineTo(4.6, 0); g.lineTo(15.4, 0); g.lineTo(17.6, 14.8); g.fill();
      sprite(g, sp, C, 8.6 + Math.sin(t * TAU) * 1.1, 12, sp.tilt * 0.4 * Math.sin(t * TAU)); break;
    }
    case 'summon': {
      const m = Math.min(3, sp.count);
      glow(g, C, 17, 9, sp.glow, 0.7); g.save(); g.translate(C, 16.8); g.scale(1, 0.32); g.rotate(t * TAU / 4); g.strokeStyle = rgba(lighten(sp.glow, 0.45), 0.9); g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.stroke(); g.beginPath(); for (let i = 0; i <= 5; i++) { const q = ((i * 2) / 5) * TAU; g.lineTo(Math.cos(q) * 7.6, Math.sin(q) * 7.6); } g.stroke(); g.restore();
      for (let i = 0; i < m; i++) { const hop = Math.abs(Math.sin(t * TAU + i * 1.1)) * 2.2; sprite(g, sp, C + (i - (m - 1) / 2) * 5.6, (m > 1 ? 11.6 : 9.8) - hop, m > 1 ? 9 : 13.5, Math.sin(t * TAU + i) * 0.1); } break;
    }
    case 'dash': {
      const p = ease(Math.min(1, t / 0.6)), out = t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1, x = 2 + p * 11.5;
      g.lineWidth = 0.9; for (let i = 0; i < 6; i++) { const y = 4 + i * 2.5, l = (4 + rnd(sp.seed, i) * 7) * bump(t * 1.1); g.strokeStyle = rgba(i % 2 ? '#ffffff' : lighten(sp.glow, 0.3), 0.65 * out); g.beginPath(); g.moveTo(x - 3 - l, y); g.lineTo(x - 3, y); g.stroke(); }
      for (let i = 3; i > 0; i--) sprite(g, sp, x - i * 2.9 * bump(t), C, 12, 0, 0.22 * out); sprite(g, sp, x, C, 12.5, roll, out); break;
    }
    case 'boost': {
      const p = bump(frac(t * 2));
      for (let i = 0; i < 3; i++) { const k = frac(t + i / 3), y = 19 - k * 18; g.strokeStyle = rgba(lighten(sp.glow, 0.35), bump(k) * 0.95); g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(3, y + 3); g.lineTo(C, y - 1.4); g.lineTo(17, y + 3); g.stroke(); }
      glow(g, C, C, 8 + p, sp.glow, 0.65); sprite(g, sp, C, C + 0.4, 11.5 + p * 1.2); break;
    }
    case 'mend': {
      const p = bump(frac(t * 2)); ring(g, C, C, 4 + t * 7, 4 + t * 7, 1, '#b8ffc8', 1 - t); glow(g, C, C, 9, lighten(sp.glow, 0.3), 0.6 + p * 0.3); sprite(g, sp, C, C, 11.5 + p * 1.6);
      g.fillStyle = '#d8ffe0'; for (let i = 0; i < 4; i++) { const k = frac(t + i / 4), x = 3 + i * 4.6, y = 18 - k * 15; g.globalAlpha = bump(k); g.fillRect(x - 1.4, y - 0.45, 2.8, 0.9); g.fillRect(x - 0.45, y - 1.4, 0.9, 2.8); } g.globalAlpha = 1; break;
    }
    case 'become': {
      const p = bump(frac(t * 2)); for (let i = 3; i > 0; i--) sprite(g, sp, C, C - i * 0.3, 12 + i * 2.6 * (0.6 + p * 0.5), 0, 0.17); glow(g, C, C, 10, sp.glow, 0.45 + p * 0.4);
      g.strokeStyle = rgba(lighten(sp.glow, 0.5), 0.8); g.lineWidth = 0.8; for (let i = 0; i < 6; i++) { const k = frac(t * 2 + rnd(sp.seed, i)), x = 2 + i * 3.2; g.beginPath(); g.moveTo(x, 20 - k * 18); g.lineTo(x, 17 - k * 18); g.stroke(); }
      sprite(g, sp, C, C, 13 + p * 1.4); break;
    }
    case 'raise': {
      const k = t < 0.4 ? ease(t / 0.4) : t > 0.86 ? 1 - ease((t - 0.86) / 0.14) : 1;
      for (let i = 0; i < 3; i++) sprite(g, sp, 4.4 + i * 5.6, 22 - k * (11 + (i === 1 ? 2 : 0)) + Math.sin(t * TAU * 6 + i) * 0.25 * (t < 0.4 ? 1 : 0), i === 1 ? 11 : 9.4);
      g.fillStyle = rgba(darken(sp.base, 0.7), 0.95); g.beginPath(); g.moveTo(0, 17); g.quadraticCurveTo(5, 15.8, 10, 17); g.quadraticCurveTo(15, 18, 20, 16.6); g.lineTo(20, 20); g.lineTo(0, 20); g.fill(); break;
    }
  }
}

function frame(g: G, sp: SceneSpec, t: number): void {
  const v = g.createRadialGradient(C, C, S * 0.36, C, C, S * 0.74);
  v.addColorStop(0, 'rgba(4,3,8,0)'); v.addColorStop(1, 'rgba(4,3,8,0.6)'); g.fillStyle = v; g.fillRect(0, 0, S, S);
  g.beginPath(); g.roundRect(0.5, 0.5, S - 1, S - 1, 3.4); g.lineWidth = 1; g.strokeStyle = darken(sp.rarity, 0.12); g.stroke();
  if (sp.rank < 2 && !sp.ult) return;
  // rare and better: a light runs around the border (two for legendary and ultimates)
  const runs = sp.rank >= 4 || sp.ult ? 2 : 1, per = (S - 2) * 4;
  const at = (d: number): [number, number] => { const q = ((d % per) + per) % per, side = S - 2, m = q % side, e = 0.7; return q < side ? [1 + m, e] : q < side * 2 ? [S - e, 1 + m] : q < side * 3 ? [S - 1 - m, S - e] : [e, S - 1 - m]; };
  for (let r = 0; r < runs; r++) for (let i = 0; i < 14; i++) { const [x, y] = at((t + r / runs) * per - i * 0.8); g.fillStyle = rgba(i ? lighten(sp.rarity, 0.6) : '#ffffff', 0.9 * (1 - i / 14)); g.beginPath(); g.arc(x, y, 0.72 * (1 - i / 18), 0, TAU); g.fill(); }
}

/** Paint the whole icon into an S × S unit square at loop position `t` (0..1). `heat` 0..1 = just cast. */
export function drawSkillScene(g: G, sp: SceneSpec, t: number, heat = 0): void {
  g.save();
  g.beginPath(); g.roundRect(0, 0, S, S, 3.8); g.clip();
  g.save(); if (sp.flip < 0) { g.translate(S, 0); g.scale(-1, 1); }
  backdrop(g, sp, t);
  if (!sp.spell) particles(g, sp, t);
  if (heat > 0) { g.translate(C, C); g.scale(1 + heat * 0.22, 1 + heat * 0.22); g.translate(-C, -C); }
  if (!sp.spell) action(g, sp, t);
  g.restore();
  if (sp.spell) drawFilm(g, sp.spell, S, t, t === STILL_AT);
  if (heat > 0) { g.globalCompositeOperation = 'lighter'; glow(g, C, C, S * 0.8, lighten(sp.glow, 0.4), heat * 0.8); g.globalCompositeOperation = 'source-over'; }
  frame(g, sp, t);
  g.restore();
}

// ---- still icons ------------------------------------------------------------------
const STILL_PX = 120;
const stills = new Map<string, string>();
/** The skill's icon as a picture (cards, tooltips, the drag ghost). */
export function skillIcon(s: SkillArt): string {
  const key = `${s.id ?? ''}|${s.kind ?? ''}|${s.rarity}|${s.element}|${JSON.stringify(s.visual)}|${JSON.stringify(s.components)}`;
  let url = stills.get(key);
  if (!url) {
    const c = document.createElement('canvas'); c.width = c.height = STILL_PX;
    const g = c.getContext('2d')!; g.scale(STILL_PX / S, STILL_PX / S);
    drawSkillScene(g, sceneFor(s), STILL_AT);
    url = c.toDataURL(); stills.set(key, url);
  }
  return url;
}

// ---- living icons -----------------------------------------------------------------
export interface LiveIcon {
  el: HTMLCanvasElement;
  set(s: SkillArt | null): void;
  /** Play the "just cast" flare and restart the attack from its first frame. */
  fire(): void;
  /** Slow down while the skill cannot be used. */
  rest(on: boolean): void;
}
interface LiveState { el: HTMLCanvasElement; spec: SceneSpec | null; clock: number; heat: number; resting: boolean; dirty: boolean; seen: boolean }

const live = new Set<LiveState>();
const FRAME_MS = 1000 / 24;
let ticking = false; let last = 0;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

function tick(now: number): void {
  if (!live.size) { ticking = false; return; }
  requestAnimationFrame(tick);
  const dt = now - last;
  if (dt < FRAME_MS - 2) return;
  last = now;
  const sec = Math.min(0.1, dt / 1000);
  for (const st of live) {
    if (!st.el.isConnected) { if (st.seen) live.delete(st); continue; }
    st.seen = true;
    if (!st.spec) continue;
    if (calm?.matches && !st.dirty) continue;
    st.heat = Math.max(0, st.heat - sec * 2.2);
    if (!calm?.matches) st.clock += sec * st.spec.tempo * (st.heat > 0 ? 1.7 : st.resting ? 0.3 : 1);
    paintLive(st);
  }
}
function paintLive(st: LiveState): void {
  const w = st.el.clientWidth; if (!w || !st.spec) return;
  const px = Math.min(256, Math.round(w * (window.devicePixelRatio || 1)));
  if (st.el.width !== px) st.el.width = st.el.height = px;
  const g = st.el.getContext('2d')!;
  g.setTransform(px / S, 0, 0, px / S, 0, 0); g.clearRect(0, 0, S, S);
  drawSkillScene(g, st.spec, calm?.matches ? STILL_AT : frac(st.clock / LOOP), st.heat);
  st.dirty = false;
}

/** An icon that plays its attack on a loop. It stops by itself once it leaves the page. */
export function liveSkillIcon(cls: string, skill: SkillArt | null = null): LiveIcon {
  const el = document.createElement('canvas'); el.className = cls; el.width = el.height = 1;
  const st: LiveState = { el, spec: null, clock: 0, heat: 0, resting: false, dirty: true, seen: false };
  const set = (s: SkillArt | null) => {
    st.spec = s ? sceneFor(s) : null; st.dirty = true;
    if (!st.spec) { el.getContext('2d')?.clearRect(0, 0, el.width, el.height); return; }
    st.clock = st.spec.phase * LOOP;
    live.add(st);
    if (!ticking) { ticking = true; last = 0; requestAnimationFrame(tick); }
  };
  set(skill);
  return { el, set, fire() { st.heat = 1; st.clock = 0; st.dirty = true; }, rest(on) { st.resting = on; } };
}
