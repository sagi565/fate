// Watcher rig: floating eyes. They squint to focus in the wind-up, then the iris blows wide and the gaze fires.
//   lantern_watcher   an eye kept burning in a wrought-iron grave lantern
//   facet_watcher     an eye set in a floating cut gem, shards in orbit
//   starborn_watcher  night-skinned beast with a galaxy iris, crescent horns and star-tipped tendrils
//   ninth_oracle      boss, painted in ./oracle.ts
import { type MobKit, type MP } from '../mobs';
import { Pen, lerp, sin, cos, stance } from './pen';
import { oracle } from './oracle';

export interface Gaze { shut: number; iris: number; look: number; beam: number; dead: boolean; hurt: boolean }

/** Lids, iris size and beam strength for this frame. */
export function gazeOf(P: MP): Gaze {
  const f = P.frame;
  if (P.dead) return { shut: 0.35 + P.dead * 0.5, iris: 0.4, look: 0, beam: 0, dead: true, hurt: false };
  if (P.anim === 'hit') return { shut: 0.62, iris: 0.42, look: -0.1, beam: 0, dead: false, hurt: true };
  if (P.anim === 'attack') return { shut: [0.4, 0.66, 0.02, 0.08, 0.22][f], iris: [0.5, 0.34, 0.8, 0.72, 0.6][f], look: [0.12, 0.05, 0.2, 0.2, 0.16][f], beam: [0, 0, 1, 0.55, 0][f], dead: false, hurt: false };
  if (P.anim === 'walk') return { shut: 0.2, iris: 0.58, look: 0.2, beam: 0, dead: false, hurt: false };
  return { shut: [0.14, 0.2, 0.85, 0.24][f], iris: [0.6, 0.57, 0.58, 0.62][f], look: 0.12, beam: 0, dead: false, hurt: false };
}

export interface EyeMats { white: number; ring: number; iris: number; inner: number; pupil: number; lid: number; lash: number; shine: number; hi: number }

/** One great eye: shaded globe, layered iris with rays, reactive pupil, wet highlights and heavy lids. */
export function greatEye(p: Pen, x: number, y: number, R: number, G: Gaze, M: EyeMats, o: { slit?: boolean; veins?: number; star?: boolean; tilt?: number; low?: number; pool?: number } = {}) {
  p.at(x, y, 0, () => {
    p.ell(0, 0, R + 0.55, R + 0.55, M.lash, { line: 0 });
    p.ell(0, 0, R, R, M.white, { line: -1, bias: 0.1 });
    p.ell(R * 0.1, R * 0.62, R * 0.8, R * 0.4, M.white, { line: -1, clip: M.white, bias: -0.18 });
    if (o.veins !== undefined) for (const [a, l] of [[-100, 0.42], [-128, 0.34], [-72, 0.3], [150, 0.3]]) p.inkc([sin(a) * R * 0.97, -cos(a) * R * 0.97, sin(a + 9) * R * (1 - l * 0.5), -cos(a + 9) * R * (1 - l * 0.5), sin(a - 4) * R * (1 - l), -cos(a - 4) * R * (1 - l)], R * 0.026, o.veins, 2, { clip: M.white });
    const q = R * G.iris, ix = R * G.look;
    if (G.dead) { for (const d of [-1, 1]) p.ink([ix - R * 0.4, R * 0.15 - d * R * 0.38, ix + R * 0.4, R * 0.15 + d * R * 0.38], R * 0.11, M.lash); }
    else {
      p.ell(ix, 0, q * 1.08, q * 1.12, M.ring, { line: -1, level: 1.4, clip: M.white });
      p.ell(ix, 0, q * 0.95, q, M.iris, { line: -1, clip: M.ring });
      p.ell(ix, q * 0.36, q * 0.72, q * 0.52, o.pool ?? M.inner, { line: -1, clip: M.iris, level: 2.4 });
      for (let i = 0; i < 14; i++) { const a = i * 25.7 + P0(p), k = i % 2 ? 0.86 : 0.7; p.ink([ix + sin(a) * q * 0.42, -cos(a) * q * 0.44, ix + sin(a + 6) * q * k, -cos(a + 6) * q * k], q * 0.035, M.inner, i % 2 ? 3.2 : 1.2, { clipAny: true }); }
      const pr = q * (G.beam ? 0.56 : 0.44);
      if (G.beam) { p.ell(ix, 0, pr * 1.25, pr * 1.25, M.shine, { line: -1 }); p.ell(ix, 0, pr * 0.55, pr * 0.55, M.pupil, { line: -1, level: 1 }); }
      else if (o.star) p.star(ix, 0, pr * 1.5, M.pupil, { level: 1 });
      else p.ell(ix, 0, o.slit ? pr * 0.42 : pr, o.slit ? pr * 1.7 : pr, M.pupil, { line: -1, level: 1 });
      p.ell(ix - q * 0.42, -q * 0.46, q * 0.27, q * 0.21, M.hi, { line: -1, level: 4 }, -30);
      p.ell(ix + q * 0.4, q * 0.42, q * 0.12, q * 0.12, M.hi, { line: -1, level: 4 });
    }
    // lids: slices of the globe closing to meet each other
    const lid = (top: boolean, c: number) => {
      const s = top ? 1 : -1, a = lerp(20, 98, c), E = R + 0.95, h = -cos(a) * E, w = sin(a) * E, pts: number[] = [], bow = R * (top ? 0.34 : 0.22) * (1 - c * 0.5);
      for (let i = 0; i <= 24; i++) { const b = lerp(-a, a, i / 24); pts.push(sin(b) * E, -cos(b) * E * s); }
      const edge: number[] = [];
      for (let i = 0; i <= 8; i++) { const u = 1 - i / 4; edge.push(w * u, (h + (1 - u * u) * bow * (G.hurt && top ? 1.6 : 0.4) + (top ? u * R * 0.1 * (G.beam ? 2 : 1) : 0)) * s); }
      p.poly([...pts, ...edge], M.lid, { line: -1, vy: 1, cx: undefined, bias: top ? 0.04 : -0.08 });
      p.ink(edge, R * 0.055, M.lash, 1);
    };
    p.at(0, 0, o.tilt ?? 0, () => { lid(false, G.shut * 0.45 + (o.low ?? 0.08)); lid(true, Math.min(1, G.shut + 0.1)); });
  });
}
/** Slow iris swirl so the eye is never quite still. */
const P0 = (p: Pen) => (p.K.seed % 40);

/** The gaze itself: a lance of light that swells, then tapers to nothing, around a white-hot core. */
export function beam(p: Pen, x: number, y: number, len: number, w0: number, w1: number, k: number, color: string, core: number) {
  const lance = (l: number, a: number, b: number, mat: number) => p.blob([x, y - a * k, x + l * 0.3, y - b * k, x + l * 0.62, y - b * 0.72 * k, x + l, y, x + l * 0.62, y + b * 0.72 * k, x + l * 0.3, y + b * k, x, y + a * k], mat, { line: -1, flat: true });
  const glow = (alpha: number, bloom: boolean) => p.K.r.m(color, { emissive: true, outline: false, rim: false, bloom, alpha });
  lance(len, w0 * 1.1, w1, glow(0.4, false)); lance(len * 0.92, w0 * 0.9, w1 * 0.66, glow(0.72, true)); lance(len * 0.8, w0 * 0.6, w1 * 0.32, core);
}

export function watcher(K: MobKit, P: MP) {
  if (K.id === 'ninth_oracle') return oracle(K, P);
  const kind = K.id === 'facet_watcher' ? 'gem' : K.id === 'starborn_watcher' ? 'star' : 'lantern';
  const e = Math.min(1, P.dead * 1.25), atk = P.anim === 'attack', walk = P.anim === 'walk';
  stance(K, P, { squash: kind === 'star' ? 0.7 : 0.3, shear: 0.3 });
  const p = new Pen(K), { r, m } = K, G = gazeOf(P);
  const ph = P.t * 360, hov = P.dead ? 0 : sin(ph) * 1.5;
  const by = -24 + hov + e * e * (kind === 'star' ? 9 : 12) + (atk ? [0, 1, -1, 0, 0][P.frame] : 0);
  const tilt = (walk ? 7 + sin(ph) * 4 : sin(ph + 60) * 2.5) + (atk ? [-4, -10, 7, 4, 0][P.frame] : 0) + (P.anim === 'hit' ? -16 : 0) + e * 42;
  const outer = kind === 'gem' ? '#ffd98a' : kind === 'star' ? '#c58aff' : '#8af0da';
  const M: EyeMats = {
    white: r.m(kind === 'star' ? '#efe6ff' : '#fbf6ee', { rim: false, contrast: 0.75 }), ring: r.m(kind === 'gem' ? '#8a3f7c' : kind === 'star' ? '#3a1668' : '#125a58', { rim: false }),
    iris: r.m(kind === 'gem' ? '#f07ab4' : kind === 'star' ? '#9a48e8' : '#2fb8a6', { rim: false, contrast: 1.1 }), inner: r.m(kind === 'gem' ? '#ffd47a' : kind === 'star' ? '#ffc648' : '#b8ffd8', { rim: false }),
    pupil: r.m('#1a1026', { rim: false }), lid: kind === 'gem' ? m.sec : m.prim, lash: r.m('#22162e', { rim: false }), shine: m.core, hi: m.eye,
  };
  const wave = (k: number, o = 0) => sin(ph + o) * k;

  if (kind === 'lantern') {
    const iron = r.m('#4a4a60', { spec: true, contrast: 1.25 }), ironDk = r.m('#2c2a3c', { spec: true }), rag = m.prim, ragDk = m.dark;
    const ghost = r.m('#59e6cc', { emissive: true, outline: false, rim: false, alpha: 0.75 });
    M.lid = r.m('#3f7f86', { contrast: 0.9 });
    p.at(0, by, tilt, () => {
      // chain swinging above
      for (let i = 0; i < 3; i++) { const x = wave(0.9, i * 40) * (i + 1) * 0.5 - (walk ? i * 1.4 : 0); p.ell(x, -19.6 - i * 2.9, i % 2 ? 0.8 : 1.4, 1.9, iron, { lw: 0.25 }); p.ell(x, -19.6 - i * 2.9, i % 2 ? 0.25 : 0.65, 1.05, ironDk, { line: -1, level: 0.8 }); }
      // grave-cloth trailing under the base
      const s = walk ? 4 : 1;
      p.poly([-7, 11, 7, 11, 5.4 - s * 0.4 + wave(0.8), 17.4, 3.4 - s * 0.4, 14.6, 1 - s + wave(1.2, 50), 21.6, -1.4 - s * 0.6, 16, -4.4 - s * 1.3 + wave(1, 90), 19.4, -5 - s * 0.5, 14.6, -8 - s + wave(0.7), 16.4], ragDk, {});
      p.poly([-6, 11, 3, 11, 1.4 - s * 0.5, 15.6, -1.4 - s * 0.8 + wave(1, 20), 18, -2.4 - s * 0.4, 14.4, -5 - s * 0.8, 15.8], rag, {});
      // back bars, then spectral fire filling the cage
      for (const x of [-6.4, 6.4]) p.cap(x * 0.6, -9, x * 0.6, 9, 0.7, 0.7, ironDk, {});
      const fl: number[] = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8; fl.push(lerp(-10, 10, u), i % 2 ? -8.4 : -14 - Math.abs(4 - i) * -0.6 + wave(1.2, i * 70)); }
      p.poly([...fl, 10.4, 3, 6, 9.4, -6, 9.4, -10.4, 3], ghost, { line: -1, flat: true });
      greatEye(p, 0.6, 0, 9, G, M, { veins: m.glow });
      if (G.beam) beam(p, 3, 0, 26, 2.6, 5.4, G.beam, outer, m.core);
      // cage: bowed front bars and hoops stay clear of the pupil
      for (const d of [-1, 1]) { p.tube([d * 6.6, -10.4, d * 11, -4, d * 11, 4, d * 6.6, 10], 1.05, 1.05, iron, {}); p.inkc([d * 6.4, -9.6, d * 10.6, -4, d * 10.6, 3], 0.25, iron, 3.6); }
      // roof
      p.poly([-10.4, -9.4, 10.4, -9.4, 5.6, -14.8, -5.6, -14.8], iron, {}); p.poly([-10.4, -9.4, -3, -9.4, -2, -14.8, -5.6, -14.8], iron, { line: -1, clip: iron, bias: 0.12 });
      p.poly([-4.4, -14.6, 4.4, -14.6, 1.2, -18, -1.2, -18], iron, {}); p.ell(0, -18.2, 1.4, 1.2, iron, {});
      p.rect(-11.4, -10.4, 22.8, 2.2, ironDk, {}); for (let i = 0; i < 5; i++) p.stud(-9 + i * 4.5, -9.4, 0.55, iron);
      for (const d of [-1, 1]) p.tube([d * 10.6, -9.6, d * 13.6, -10.4, d * 13.4, -13], 0.8, 0.35, iron, { lw: 0.25 });
      // base with a small cross and spikes
      p.poly([-8.6, 8.8, 8.6, 8.8, 7, 12.4, -7, 12.4], iron, {}); p.rect(-9.6, 8, 19.2, 1.9, ironDk, {});
      p.rect(-0.5, 9.9, 1, 2.6, m.glow, { line: -1, level: 2 }); p.rect(-1.3, 10.5, 2.6, 0.8, m.glow, { line: -1, level: 2 });
      p.poly([-1.7, 12.2, 1.7, 12.2, 0, 16], iron, {});
    });
    if (!P.dead) for (let i = 0; i < 3; i++) p.ell(-11 + i * 10 + wave(1.4, i * 100), by - 15 - ((P.frame * 2 + i * 3) % 7), 0.65, 0.9, ghost, { line: -1 });
    return;
  }

  if (kind === 'gem') {
    const c1 = m.prim, c2 = r.m('#ffc4de', { spec: true, contrast: 1.1 }), c3 = r.m('#bfe6ff', { spec: true, contrast: 1.1 }), c4 = r.m('#e6ccff', { spec: true, contrast: 1.1 }), gold = r.m('#eebd58', { spec: true });
    M.lid = r.m('#d9a0d8', { spec: true });
    const orbit = (front: boolean) => { for (let i = 0; i < 5; i++) {
      const a = i * 72 + P.t * (walk ? 144 : 72) + (atk ? P.frame * 30 : 0), z = sin(a);
      if (z > 0 !== front) continue;
      const q = 0.8 + z * 0.25, rad = atk ? [20, 15, 23, 22, 20][P.frame] : 20;
      p.shard(cos(a) * rad * (1 + e * 0.3), by + 10 + z * 4.5 + e * 3, 12 + cos(a) * 26 + e * i * 40, 7.4 * q, 1.9 * q, [c2, c3, c1, c4, c3][i]);
    } };
    orbit(false);
    p.at(0, by, tilt, () => {
      // brilliant-cut body: tall octagon, eight planes round the socket
      const O = [0, -21, 10.4, -13.5, 14.4, 0, 9.6, 12, 0, 20, -9.6, 12, -14.4, 0, -10.4, -13.5], I = [0, -11.6, 8.2, -8.2, 11, 0, 8, 8.2, 0, 11.4, -8, 8.2, -11, 0, -8.2, -8.2];
      p.poly(O, c1, { flat: true });
      const lv = [2.5, 1.7, 1.1, 1, 1.4, 1.9, 2.6, 3.3], ms = [c2, c4, c4, c3, c1, c3, c1, c1];
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; p.poly([O[i * 2] * 1.08, O[i * 2 + 1] * 1.08, O[j * 2] * 1.08, O[j * 2 + 1] * 1.08, I[j * 2], I[j * 2 + 1], I[i * 2], I[i * 2 + 1]], ms[i], { line: -1, flat: true, level: lv[i], clip: c1 }); }
      for (let i = 0; i < 8; i++) p.ink([O[i * 2], O[i * 2 + 1], I[i * 2], I[i * 2 + 1]], 0.17, m.eye, 3.6, { clipAny: true });
      p.poly([-7.4, -11, -3.4, -15.4, -1.6, -13, -5, -9.4], m.eye, { line: -1, level: 4, flat: true, clipAny: true });
      p.ell(0, 0, 11.2, 11.2, gold, { lw: 0.35 });
      for (let i = 0; i < 8; i++) p.stud(sin(i * 45 + 22) * 10.3, -cos(i * 45 + 22) * 10.3, 0.6, gold);
      greatEye(p, 0, 0, 9, G, M, { star: true });
      if (G.beam) for (const [dy, c] of [[-1, '#ff9ac8'], [1, '#8fdcff'], [0, outer]] as const) p.at(3, 0, dy * 12, () => beam(p, 0, 0, dy ? 21 : 27, 2, dy ? 3 : 4, G.beam, c, m.core));
      // prongs + gilt crest
      for (const a of [45, 135, 225, 315]) p.at(sin(a) * 10.6, -cos(a) * 10.6, a, () => p.poly([-1.7, 1.6, 0, -3, 1.7, 1.6], gold, { lw: 0.25 }));
      p.star(-6.4, -12.6, 2.6, m.core); p.star(8.6, 9, 1.6, m.core);
    });
    orbit(true);
    return;
  }

  // ---------------------------------------------------------------- starborn
  const skin = m.prim, skinDk = m.dark, gold = r.m('#f2c55c', { spec: true, contrast: 1.15 }), neb = r.m('#a24ad0', { rim: false }), neb2 = r.m('#3f6be0', { rim: false });
  M.lid = skin;
  // tendrils stream below, each tipped with a star
  const back = walk ? 1 : atk ? P.lunge * 0.8 : 0;
  for (const [i, x] of [-8, 8, -4, 4, 0].entries()) {
    const w = wave(2.2, i * 65), l = [7, 6.5, 10.5, 9.5, 12.5][i] * (1 - e * 0.4);
    const tx = x * 1.25 - back * 6 + w, ty = by + 9 + l;
    p.tube([x, by + 8, x * 1.2 - w * 0.6 - back, by + 9 + l * 0.35, x * 1.05 + w * 0.7 - back * 3.4, by + 9 + l * 0.7, tx, Math.min(-2, ty)], 2.2, 0.5, i < 2 ? skinDk : skin, {});
    p.star(tx, Math.min(-2, ty), i === 4 ? 2.9 : 2.3, gold, { line: 0, lw: 0.2, level: undefined }); p.star(tx, Math.min(-2, ty), 1.2, m.core);
  }
  p.at(0, by, tilt, () => {
    // stalks with watching stars
    for (const [i, [x, h]] of ([[-8, 7], [-3.6, 9.4], [4, 9.2], [8.4, 6.6]] as const).entries()) {
      const w = wave(1.4, i * 80) - back;
      p.tube([x * 0.9, -9, x * 1.1 + w * 0.3, -12 - h * 0.5, x * 1.25 + w, -12 - h], 1.5, 0.95, skinDk, {});
      p.ell(x * 1.25 + w, -12.4 - h, 2.1, 2.1, M.white, { lw: 0.3 }); p.ell(x * 1.25 + w + 0.5, -12.3 - h, 1.25, 1.35, neb, { line: -1, clip: M.white }); p.ell(x * 1.25 + w + 0.6, -12.3 - h, 0.6, 0.7, M.pupil, { line: -1, level: 1 }); p.ell(x * 1.25 + w - 0.4, -13.1 - h, 0.45, 0.45, m.eye, { line: -1, level: 4 });
    }
    // crescent horns
    for (const d of [-1, 1]) p.blob([d * 9, -8.6, d * 14.6, -8.6, d * 18.4, -14, d * 17, -20, d * 14.8, -15, d * 11.4, -13], d < 0 ? gold : gold, { bias: d < 0 ? 0 : -0.08 });
    p.ell(0, 0, 14, 13.4, skin, {});
    // nebula drifting under the skin
    p.blob([-13, 2, -9, -3, -6, 5, -1, 10, 5, 11.4, -2, 13, -9, 9.4], neb, { line: -1, clip: skin, level: 1.7, flat: true }); p.blob([-10, 6, -5, 8.4, 2, 12, -5, 12], neb2, { line: -1, clipAny: true, level: 2.2, flat: true });
    p.blob([3, -13, 9, -11, 12.6, -5, 9.4, -7.4], neb, { line: -1, clip: skin, level: 1.8, flat: true });
    p.ell(-7, -8, 3.4, 1.7, skin, { line: -1, level: 3.2 }, -40);
    for (const [x, y, q] of [[-11, -2, 1.1], [-8.4, 7.4, 1.4], [-2, 11, 0.9], [6.4, 10.6, 1.2], [11.6, 4.6, 0.8], [2, -11.6, 1.1], [-11.4, 3.4, 0.7]]) p.star(x, y, q, m.core);
    greatEye(p, 1.8, -0.6, 9.6, G, M, { slit: true, veins: neb });
    if (G.beam) { beam(p, 4.4, -0.6, 27, 3, 6, G.beam, outer, m.core); for (const [x, y] of [[16, -6], [24, 6], [30, -4]]) p.star(x, y, 2.2 * G.beam, m.core); }
    // small fanged pout under the eye
    if (atk && P.frame >= 2 && P.frame < 4) p.ell(3, 11, 2.4, 1.2, m.mouth, { lw: 0.25 });
    else p.inkc([1, 11, 3, 11.6, 5, 10.8], 0.3, M.lash, 1);
    p.poly([1.8, 11, 2.8, 11.1, 2.3, 12.4], m.tooth, { line: -1 }); p.poly([3.6, 11.1, 4.6, 10.9, 4.2, 12.3], m.tooth, { line: -1 });
  });
}
