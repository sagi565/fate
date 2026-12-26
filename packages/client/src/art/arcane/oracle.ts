// Oracle of the Ninth Sky: a cosmic eye in a golden sun-mask, wrapped in armillary rings and a mantle of night,
// with gauntleted hands of starlight and nine stars wheeling behind it (the ninth burns at the zenith).
import { type MobKit, type MP } from '../mobs';
import { Pen, lerp, sin, cos, stance } from './pen';
import { beam, gazeOf, greatEye, type EyeMats } from './watcher';

export function oracle(K: MobKit, P: MP) {
  const atk = P.anim === 'attack', walk = P.anim === 'walk', e = Math.min(1, P.dead * 1.2), f = P.frame;
  stance(K, P, { squash: 0.15, lunge: 0.5, shear: 0.15, dx: -1.5 });
  const p = new Pen(K), { r, m } = K, G = gazeOf(P);
  const ph = P.t * 360, hov = P.dead ? 0 : sin(ph) * 1;
  const cy = -31 + hov + e * 5, tilt = (walk ? 4 + sin(ph) * 2 : sin(ph + 60) * 1.4) + (atk ? [-2, -6, 4, 3, 0][f] : 0) + (P.anim === 'hit' ? -9 : 0) + e * 26;

  const gold = r.m('#f0bf56', { spec: true, contrast: 1.2 }), goldDk = r.m('#a9702e', { spec: true }), night = m.prim, nightDk = r.m('#241a58');
  const neb = r.m('#8a3cc8', { rim: false }), neb2 = r.m('#2f62d8', { rim: false }), silver = r.m('#c6cdf0', { spec: true, contrast: 1.15 });
  const starM = r.m('#ffe9a8', { emissive: true, outline: false, rim: false });
  const palm = r.m('#5648c0', { spec: true, contrast: 1.2 });
  const M: EyeMats = {
    white: r.m('#2a1a5c', { rim: false, contrast: 1.2 }), ring: r.m('#f4b84a', { rim: false }), iris: r.m('#c43ce0', { rim: false, contrast: 1.2 }), inner: r.m('#ffd880', { rim: false }),
    pupil: r.m('#0c0618', { rim: false }), lid: gold, lash: r.m('#3a2010', { rim: false }), shine: m.core, hi: m.eye,
  };
  const spin = P.t * (walk ? 80 : 40) + (atk ? [0, 14, 60, 80, 90][f] : 0);
  const R2 = atk ? [1, 0.93, 1.06, 1.04, 1][f] : 1;

  // ------------------------------------------------------------------ mantle of night, open below the eye
  const w = (k: number, o = 0) => sin(ph + o) * k, drag = walk ? 3.5 : atk ? P.lunge * 2 : 0;
  p.poly([-15, cy + 2, 15, cy + 2, 17 - drag * 0.3 + w(0.6), cy + 13, 12.4 - drag * 0.5, cy + 12.4, 13 - drag + w(1, 40), cy + 22, 6.8 - drag * 0.8, cy + 17.6, 5 - drag * 1.4 + w(1, 80), cy + 27, 0 - drag, cy + 20.6, -5.6 - drag * 1.6 + w(1, 120), Math.min(-1, cy + 28.4), -7.6 - drag, cy + 18.4, -14 - drag * 1.4 + w(1, 160), cy + 22.6, -13.4 - drag * 0.6, cy + 13, -18 - drag + w(0.6, 200), cy + 13.6], nightDk, { vy: 0.6 });
  p.blob([-11, cy + 8, -2, cy + 11, 9, cy + 8, 10 - drag * 0.6, cy + 15, 3 - drag, cy + 20, -4 - drag, cy + 19, -11 - drag * 0.8, cy + 17], night, { line: -1, clip: nightDk });
  p.blob([-10, cy + 12, -3, cy + 14, 4 - drag, cy + 17, -2 - drag, cy + 21, -9 - drag, cy + 17], neb, { line: -1, clip: night, level: 1.6, flat: true });
  p.blob([3, cy + 11, 9, cy + 11, 8 - drag * 0.6, cy + 16, 3, cy + 15], neb2, { line: -1, clip: night, level: 1.6, flat: true });
  const cst = [-10 - drag * 0.7, cy + 15, -4.4 - drag * 0.7, cy + 13.4, 0.6 - drag * 0.8, cy + 17, 6 - drag * 0.6, cy + 14, 9 - drag * 0.6, cy + 17];
  p.ink(cst, 0.16, starM, 2); for (let i = 0; i < 5; i++) p.star(cst[i * 2], cst[i * 2 + 1], i % 2 ? 1.2 : 1.6, m.core);
  for (const [x, y, o] of [[13 - drag, 22, 40], [5 - drag * 1.4, 27, 80], [-14 - drag * 1.4, 22.6, 160]] as const) p.star(x + w(1, o), Math.min(-2, cy + y), 2, starM);

  p.at(0, cy, tilt, () => {
    // ---------------------------------------------------------------- halo wheel with nine stars
    p.ell(0, 0, 21.4 * R2, 21.4 * R2, gold, {}); p.ell(0, 0, 20 * R2, 20 * R2, nightDk, { line: 0 });
    p.ell(-3, -3, 15, 15, night, { line: -1, clip: nightDk }); p.blob([-19, -4, -12, -14, -4, -18, -9, -10, -15, 2], neb, { line: -1, clipAny: true, level: 1.4, flat: true }); p.blob([10, -16, 18, -7, 18.6, 5, 14, -2], neb2, { line: -1, clipAny: true, level: 1.4, flat: true });
    for (let i = 0; i < 36; i++) p.ink([sin(i * 10) * 20.2 * R2, -cos(i * 10) * 20.2 * R2, sin(i * 10) * (i % 3 ? 19.2 : 18.2) * R2, -cos(i * 10) * (i % 3 ? 19.2 : 18.2) * R2], 0.16, gold, 2.6, { clipAny: true });
    for (let i = 1; i < 9; i++) { const a = i * 40 + spin * 0.5; if (Math.abs(((a + 180) % 360) - 180) < 14) continue; p.star(sin(a) * 20.7 * R2, -cos(a) * 20.7 * R2, 3, gold, { line: 0, level: undefined, lw: 0.25 }); p.star(sin(a) * 20.7 * R2, -cos(a) * 20.7 * R2, 1.7, m.core); }

    // ---------------------------------------------------------------- armillary rings: back halves
    const ring = (a: number, rx: number, ry: number, mat: number, front: boolean, q: number, planet: number, pm: number) => p.at(0, 0, a, () => {
      const pts: number[] = [];
      for (let i = 0; i <= 40; i++) { const t = (front ? 0 : 180) + 90 * (1 - Math.cos((i / 40) * Math.PI)); pts.push(cos(t) * rx * R2, sin(t) * ry * R2); }
      p.tube(pts, q, q, mat, { bias: front ? 0 : -0.18, lw: 0.3 }, 1);
      if (front) p.ink(pts.map((v, i) => (i % 2 ? v - q * 0.35 : v)), 0.16, mat, 3.8);
      const t = ((planet % 360) + 360) % 360;
      if (t < 180 === front) { const x = cos(t) * rx * R2, y = sin(t) * ry * R2, k = front ? 2.4 : 1.8; p.ell(x, y, k, k, pm, {}); p.ell(x - k * 0.3, y - k * 0.35, k * 0.35, k * 0.28, m.eye, { line: -1, level: 4 }); }
    });
    const wob = P.dead ? e * 30 : sin(ph) * 3;
    const rings = (front: boolean) => { ring(-24 + wob, 27, 8, gold, front, 1.05, spin * 3 + 30, neb2); ring(34 - wob, 25, 6.4, silver, front, 0.8, -spin * 3 + 150, neb); };
    rings(false);

    // ---------------------------------------------------------------- sun mask + the eye
    for (let i = 0; i < 16; i++) { const a = i * 22.5 + 11.25, l = i % 2 ? 17.4 : 19; p.poly([sin(a - 7) * 13, -cos(a - 7) * 13, sin(a) * l, -cos(a) * l, sin(a + 7) * 13, -cos(a + 7) * 13], i % 2 ? goldDk : gold, { lw: 0.3 }); }
    p.ell(0, 0, 14.6, 14.6, gold, {}); p.ell(0, 0, 13.4, 13.4, goldDk, { line: 0 });
    for (let i = 0; i < 24; i++) p.ell(sin(i * 15) * 14, -cos(i * 15) * 14, 0.32, 0.32, gold, { line: -1, level: 4 });
    greatEye(p, 0, 0, 12.2, G, M, { slit: true, low: 0.02, pool: r.m('#ff7ad8', { rim: false }) });
    // engraved lids: a crescent and rays
    if (!P.dead && G.shut < 0.6) for (const a of [-42, -22, 0, 22, 42]) p.ink([sin(a) * 12, -cos(a) * 12, sin(a) * 10.9, -cos(a) * 10.9], 0.24, goldDk, 1.4, { clip: gold });
    // galaxy dust in the sclera
    for (const [x, y, q] of [[-9.4, 1.4, 0.9], [-7.4, 5.4, 0.7], [9.8, 3, 0.8], [-9, -3, 0.6], [7, 7.4, 0.9], [-3, 9.4, 0.7]]) p.star(x, y, q, m.core, { clip: M.white });
    // zenith: the ninth star over a crescent
    p.at(0, -20.6 * R2, 0, () => {
      const c: number[] = [];
      for (let i = 0; i <= 12; i++) { const a = lerp(62, 298, i / 12); c.push(sin(a) * 5.4, -1 - cos(a) * 5); }
      for (let i = 12; i >= 0; i--) { const a = lerp(62, 298, i / 12); c.push(sin(a) * 4, -2.6 - cos(a) * 4); }
      p.poly(c, gold, { vy: 1 });
      p.star(0, -4.2, 5.4, gold, { line: 0, level: undefined }); p.star(0, -4.2, 3.6, starM); p.ell(0, -4.2, 0.9, 0.9, m.core, { line: -1 });
    });
    rings(true);
    if (G.beam) { beam(p, 3, 0, 34, 4, 8.4, G.beam, '#cf86ff', m.core); for (const [x, y, q] of [[18, -7, 3], [27, 7, 2.6], [33, -6, 2.2]]) p.star(x, y, q * G.beam, m.core); }
  });

  // ------------------------------------------------------------------ floating gauntlets
  const hand = (x: number, y: number, a: number, d: number, open: number) => p.at(x, y, a, () => {
    p.blob([-3, 5.6, -2.2, 1.6, 2.2, 1.6, 3, 5.6, 0, 7.2], gold, {}); p.inkc([-2.8, 5, 0, 6, 2.8, 5], 0.3, goldDk, 1.6); p.ell(0, 3.6, 0.9, 0.9, neb, { lw: 0.2 });
    p.star(-1.6 - drag * 0.2, 9.4, 1.3, starM); p.star(1.2, 11, 0.9, m.core);
    const g = r.newGroup();
    for (let i = 0; i < 3; i++) { const q = (i - 1) * (8 + open * 15); const a0 = (i - 1) * 1.5, x1 = a0 + sin(q) * 3.4, y1 = -1 - cos(q) * 3.4, x2 = x1 + sin(q * 0.4) * 3, y2 = y1 - cos(q * 0.4) * 3; p.tube([a0, -1, x1, y1, x2, y2], 1.15, 0.5, palm, { g }); p.cap(lerp(x1, x2, 0.45), lerp(y1, y2, 0.45), x2, y2, 0.75, 0.2, gold, { lw: 0.2 }); }
    p.cap(d * 1.6, 0.6, d * (3.2 + open), -1.6, 0.95, 0.65, palm, { g }); p.ell(0, 0, 2.6, 2.4, palm, { g });
    p.star(0, 0.1, 1.9, starM);
  });
  const hy = cy + 13 + e * 3;
  const L = atk ? [[-22, 0, -20], [-26, -6, -44], [-24, 2, -60], [-23, 1, -50], [-22, 0, -20]][f] : [-23, w(1.4, 90), -16 + w(5)];
  const Rr = atk ? [[22, -1, 14], [20, -10, -14], [31, -2, 78], [30, -1, 74], [25, 0, 34]][f] : [22.5, w(1.4, 200), 16 - w(5)];
  hand(L[0], hy + L[1] * 1.2, L[2], 1, atk ? 0.9 : 0.4);
  hand(Rr[0], hy + Rr[1] * 1.2, Rr[2], -1, atk && f >= 2 ? 1 : 0.4);
}
