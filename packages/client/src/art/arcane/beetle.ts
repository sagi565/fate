// Beetle rig: domed wing cases that hinge open in the wind-up, gauzy wings, then a horn-first charge.
//   prism_beetle   carapace of cut crystal, a spire for a horn
//   brass_scarab   riveted clockwork with a turning gear behind glass and wrench-like mandibles
//   comet_beetle   star-rock shell cracked with fire, Hercules horns, a burning comet tail
import { eyePair, moodOf, type MobKit, type MP } from '../mobs';
import { Pen, joint, lerp, sin, cos, stance } from './pen';

export function beetle(K: MobKit, P: MP) {
  const kind = K.id === 'brass_scarab' ? 'brass' : K.id === 'comet_beetle' ? 'comet' : 'prism';
  const atk = P.anim === 'attack', walk = P.anim === 'walk', flip = P.dead > 0.35;
  stance(K, P, { squash: 0.5, flip, dy: P.dead ? [-6, -32, -29, -28, -28][P.frame] - (kind === 'prism' && flip ? 6 : 0) : 0, dx: atk ? [-1, -4, 2, 2, 0][P.frame] : -1 });
  const p = new Pen(K), { r, m } = K, mood = moodOf(K, P);
  const ph = P.t * 360, br = P.anim === 'idle' ? sin(ph) : 0;
  const open = atk ? [0.35, 1, 0.7, 0.3, 0.08][P.frame] : P.dead ? 0.35 : P.anim === 'hit' ? 0.3 : Math.max(0, br) * 0.07;
  const pitch = atk ? [-3, -11, 9, 6, 1][P.frame] : walk ? sin(ph * 2) * 1.8 : P.anim === 'hit' ? -9 : 0;
  const by = -12 + (walk ? -Math.abs(sin(ph)) * 1.3 : br * 0.5) + (atk ? [0, -1.5, -1, 0, 0][P.frame] : 0);

  const shell = m.prim, shellDk = m.dark, under = m.sec, trim = m.acc;
  const legM = kind === 'prism' ? m.sec : kind === 'brass' ? r.m('#7a5a3c', { spec: true }) : r.m('#3c3354', { spec: true });
  const legDk = r.m(kind === 'prism' ? '#252247' : kind === 'brass' ? '#4c3628' : '#251f38');
  const wingM = r.m(kind === 'prism' ? '#c8f4ff' : kind === 'brass' ? '#bff0e4' : '#ffd0a0', { alpha: 0.62, rim: false, contrast: 0.6 });
  const cr1 = r.m('#8fe6ff', { spec: true, contrast: 1.15 }), cr2 = r.m('#e79bff', { spec: true, contrast: 1.15 }), cr3 = r.m('#8a9bff', { spec: true, contrast: 1.15 });
  const glass = r.m('#1f3d44', { rim: false }), rock = r.m('#5a4c7c', { contrast: 1.1 });
  const hot = r.m('#ff8a2a', { emissive: true, outline: false, rim: false }), hotDeep = r.m('#ff4e3a', { emissive: true, outline: false, rim: false });
  const steam = r.m('#f4f6fa', { alpha: 0.75, outline: false, rim: false, contrast: 0.5 });

  // ------------------------------------------------------------------ comet tail streams behind the body
  if (kind === 'comet' && !flip) {
    const f = sin(ph * (walk ? 2 : 1)), len = walk ? 5 : atk && P.frame >= 2 ? 9 : 2;
    const tail = (d: number, w: number, mat: number, lv?: number) => p.blob([-10, by - 9 * w, -18 - d * 0.4, by - 9 * w + f, -26 - d, by - 11 * w - f * 1.4, -21 - d * 0.7, by - 4 * w, -29 - d * 1.2, by - 1 + f * 1.2, -20 - d * 0.6, by + 2 * w, -23 - d * 0.8, by + 5.5 * w - f, -10, by + 5 * w], mat, { line: -1, ...(lv ? { level: lv } : {}) });
    tail(len, 1, hotDeep, 2); tail(len * 0.7 - 4, 0.72, hot, 2.4); tail(len * 0.4 - 8, 0.45, m.core);
    for (let i = 0; i < 4; i++) p.star(-23 - i * 3 - ((P.frame * 1.7 + i) % 3), by - 13 + i * 5 + f, 1.4 - i * 0.15, m.core);
  }

  // ------------------------------------------------------------------ legs: alternating tripods
  const leg = (i: number, back: boolean) => {
    const phase = ph + ((i + (back ? 1 : 0)) % 2 ? 180 : 0);
    const hx = [-7, 0, 7][i] + (back ? 1.5 : 0), hy = by + 4.5;
    let fx = [-12.5, -0.5, 11.5][i] + (back ? 2.5 : 0), fy = back ? -1.1 : -0.3;
    if (walk) { fx += sin(phase) * 3.6; fy -= Math.max(0, cos(phase)) * 3; }
    if (atk && P.frame === 2) fx -= 3.5;
    if (atk && P.frame === 1 && i === 2) { fx += 2; fy -= 5; }
    if (flip) { fx = hx + (i - 1) * 4 + sin(P.frame * 120 + i * 90) * 2; fy = by + 14; }
    const [kx, ky] = joint(hx, hy, fx, fy, 6.6, 7.6, i === 0 ? 1 : -1);
    const mat = back ? legDk : legM, g = r.newGroup(), b = back ? -0.1 : 0;
    p.cap(hx, hy, kx, ky, 2, 1.5, mat, { g, bias: b });
    p.cap(kx, ky, fx, fy, 1.4, 0.75, mat, { g, bias: b });
    p.cap(fx, fy, fx + 2.4, fy + 0.1, 0.75, 0.5, mat, { g, bias: b });
    if (kind === 'brass') p.stud(kx, ky, 0.95, back ? m.dark : m.gold);
    else if (kind === 'prism') p.poly([kx - 1.4, ky + 0.4, kx + (i ? 0.4 : -0.4), ky - 2.6, kx + 1.3, ky + 0.5], back ? cr3 : cr1, { lw: 0.22 });
    else if (!back) p.ink([lerp(kx, fx, 0.15), lerp(ky, fy, 0.15), lerp(kx, fx, 0.7), lerp(ky, fy, 0.7)], 0.32, hot, 2.4);
  };
  for (const i of [0, 1, 2]) leg(i, true);

  // ------------------------------------------------------------------ wing case, in its hinge frame (front edge at the origin)
  const facets = (dim: number) => {
    // cut gem: a fan of planes around an off-centre table
    const rim = [0, 0, -6.4, -5.2, -14.4, -5.4, -21.6, -1, -25, 6.4, -20, 12, -10, 13, 0.6, 10.6];
    const o = rim.map((v, i) => (i % 2 ? 3.6 + (v - 3.6) * 1.08 : -12 + (v + 12) * 1.08));
    const tb = [-6, 1.2, -13.4, 0.4, -17.4, 5, -9.4, 7.4];
    const lv = [3.3, 3.5, 2.7, 2, 1.5, 1.2, 1.6, 2.3], ms = [cr1, shell, cr2, shell, cr3, shell, cr3, cr1];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8, a = Math.floor(i / 2), b = Math.floor(((i + 1) % 8) / 2);
      p.poly([o[i * 2], o[i * 2 + 1], o[j * 2], o[j * 2 + 1], tb[b * 2], tb[b * 2 + 1], tb[a * 2], tb[a * 2 + 1]], ms[i], { line: -1, flat: true, level: lv[i] - dim, clip: shell });
    }
    p.poly(tb, cr1, { line: -1, flat: true, level: 3 - dim, clipAny: true }); p.poly([tb[0], tb[1], tb[2], tb[3], tb[6], tb[7]], cr1, { line: -1, flat: true, level: 3.7 - dim });
    if (!dim) {
      for (let i = 0; i < 4; i++) p.ink([rim[i * 4], rim[i * 4 + 1], tb[i * 2], tb[i * 2 + 1], tb[((i + 1) % 4) * 2], tb[((i + 1) % 4) * 2 + 1]], 0.16, m.eye, 3.4, { clipAny: true });
      p.star(-12, 1.6, 2.4, m.core);
    }
  };
  const OUT = [0, 0, -6.4, -5.2, -14.4, -5.4, -21.6, -1, -25, 6.4, -20, 12, -10, 13, 0.6, 10.6];
  const wingCase = (far: boolean) => {
    if (kind === 'prism') {
      if (!far) for (const [x, y, a, l, w, c] of [[-17, 0, -34, 9, 2.1, cr3], [-6, -3.6, 10, 8, 2, cr2], [-12.6, -3, -12, 12.5, 2.8, cr1]] as const) p.shard(x, y, a, l, w, c);
      p.poly(OUT, shell, { flat: true });
      facets(far ? 0.8 : 0);
      return;
    }
    p.blob(OUT, far ? shellDk : shell, { vy: 1 });
    if (far) return;
    if (kind === 'brass') {
      p.inkc([-1.6, 8.6, -10, 10.6, -19, 9.6, -23, 5.6], 0.4, shell, 0.8); p.inkc([-1.6, 8.1, -10, 10.1, -18.8, 9.1, -22.6, 5.4], 0.2, shell, 3.6);
      p.inkc([-3.6, -2.4, -5, 4, -3.4, 9.4], 0.34, shell, 0.8); p.inkc([-19.4, -1.6, -18.6, 4, -20, 9.6], 0.34, shell, 0.8);
      p.inkc([-6.4, -3.4, -12, -4, -17, -2.4], 0.65, shell, 3.9);
      // gear turning behind a porthole
      p.ell(-11.6, 3.2, 5.5, 5.4, m.gold, { lw: 0.35 }); p.ell(-11.6, 3.2, 4.4, 4.3, glass, { line: 0 });
      p.gear(-11.6, 3.2, 3.8, 8, walk ? P.t * 90 : P.frame * 11, trim, glass, { line: -1 });
      p.inkc([-14.6, 1.4, -13, -0.2, -11, -0.6], 0.4, m.eye, 3.4);
      for (const [x, y] of [[-1.6, 2], [-2, 6.4], [-21.4, 2], [-22, 6]]) p.stud(x, y, 0.62, m.gold);
      for (let i = 0; i < 6; i++) p.stud(-11.6 + sin(i * 60 + 30) * 4.95, 3.2 - cos(i * 60 + 30) * 4.85, 0.36, m.gold);
    } else {
      // molten cracks, craters and embedded stars
      for (const [x, y, q] of [[-7, -1, 2], [-17, 2.6, 2.6], [-8.6, 8, 1.7]]) { p.ell(x, y, q * 1.2, q, shellDk, { line: -1, clip: shell }); p.inkc([x - q, y + q * 0.5, x, y + q * 0.95, x + q, y + q * 0.4], 0.26, shell, 3.2); }
      p.ink([-1, 5, -5, 3.4, -9, 4.6, -12.6, 1.6, -16.4, -2.4, -20, -1.4], 0.52, hot, 2.2); p.ink([-12.6, 1.6, -13.4, 6.6, -18, 8.6, -21.6, 7.4], 0.48, hot, 2.2);
      p.ink([-5, 3.4, -4.6, 8, -6.4, 11], 0.4, hot, 2.2); p.ink([-9, 4.6, -11, 9.8], 0.36, hot, 2.2);
      p.ink([-5, 3.4, -9, 4.6, -12.6, 1.6], 0.2, m.core, 3); 
      for (const [x, y, q] of [[-4.4, -1.8, 1.1], [-12, -3, 1.4], [-16.6, 5.4, 0.9], [-21.4, 3.4, 1]]) p.star(x, y, q, m.glow);
      for (const [x, y, a, l, w] of [[-15, -4, -20, 5, 2], [-8, -4.4, 4, 4, 1.8]]) p.at(x, y, a, () => p.poly([-w, 1.4, -w * 0.4, -l, w * 0.5, -l * 0.7, w, 1.4], shell, {}));
    }
  };

  p.at(0, by, pitch, () => {
    const hx = 6.5, hy = -7.5;
    p.at(hx, hy, open * 46, () => wingCase(true));
    if (open > 0.25) {
      // gauze wings beating under the raised cases
      const f = atk ? [10, 34, -16, 12, 0][P.frame] : 8;
      for (const [a, k] of [[26 + f, 0.86], [10 + f * 0.6, 1]]) p.at(4, -5, a * open, () => {
        p.blob([0, 0, -8 * k, -5, -20 * k, -6.4, -27 * k, -2.4, -22 * k, 2.4, -10 * k, 3], wingM, {});
        p.inkc([-1, 0, -12 * k, -2.8, -25 * k, -3], 0.2, m.eye, 3); p.inkc([-4, 0.4, -12 * k, 0.8, -21 * k, 0.8], 0.16, m.eye, 3);
      });
    }
    // segmented belly
    p.blob([6, -5.5, -4, -8, -14, -4.6, -18.4, 1, -15, 5.4, -4, 7.2, 7, 6], under, { vy: 1 });
    for (let i = 0; i < 4; i++) p.inkc([-1.5 - i * 4.2, -6, -3 - i * 4, 0, -1.5 - i * 3.8, 6.2 - i * 0.4], 0.3, under, 0.9, { clip: under });
    if (open > 0.25) p.ell(-6, -4.4, 8, 2.4, kind === 'comet' ? hot : m.glow, { line: -1, clip: under });
    p.at(hx, hy, open * 30, () => wingCase(false));
  });
  if (kind === 'brass' && atk && P.frame <= 3 && P.frame > 0) for (let i = 0; i < 3; i++) p.puff(-15 - i * 5 - P.frame, by - 9 - i * 4.4 - P.frame * 1.6, 2 + i * 0.6, steam);
  for (const i of [0, 1, 2]) leg(i, false);

  // ------------------------------------------------------------------ thorax, head, horn
  p.at(0, by, pitch, () => {
    const nod = atk ? [-6, -22, kind === 'brass' ? 2 : 14, kind === 'brass' ? 1 : 9, 2][P.frame] : walk ? sin(ph) * 3 : br * 2;
    if (kind === 'prism') {
      const o = [2.6, -8, 8, -10.6, 14, -7.4, 16, 0, 12.4, 6.4, 5.6, 7, 2, 2];
      p.poly(o, shell, { flat: true });
      p.poly([2.6, -8, 8, -10.6, 9, -3.4, 4.6, -1], cr1, { line: -1, clip: shell, flat: true, level: 3.3 }); p.poly([8, -10.6, 14, -7.4, 9, -3.4], cr2, { line: -1, clip: shell, flat: true, level: 2.9 });
      p.poly([4.6, -1, 9, -3.4, 12.4, 6.4, 5.6, 7, 2, 2], cr3, { line: -1, clip: shell, flat: true, level: 1.7 });
      p.shard(7.4, -8.4, -8, 6, 1.7, cr2);
    } else {
      p.blob([2.2, -7.6, 8, -9.8, 13.6, -6.8, 15.4, 0, 12, 6.2, 5.6, 6.8, 1.8, 1], kind === 'comet' ? shell : shell, { vy: 1 });
      p.inkc([4, -6.4, 3.8, 0, 6, 5.6], 0.32, shell, 0.8);
      if (kind === 'brass') { p.inkc([6, -7.4, 9, -8, 11.6, -6.4], 0.6, shell, 3.9); p.stud(5.6, -4, 0.6, m.gold); p.stud(5.6, 1.6, 0.6, m.gold); p.ell(9, 0.4, 2.4, 2.4, m.gold, { lw: 0.3 }); p.ell(9, 0.4, 1.6, 1.6, m.glow, { line: 0 }); }
      else { p.ink([4.4, -3.6, 7.4, -1.6, 7, 2.6, 9.6, 5], 0.45, hot, 2.2); p.star(9, -5.4, 1.5, m.glow); }
    }
    if (kind === 'comet') {
      // upper Hercules horn springs from the thorax
      p.at(10, -7, nod * 0.5, () => { p.tube([-1, 1.6, 2, -4.4, 8, -8.6, 15, -8.2, 18.6, -5.4], 3, 0.4, rock, {}); p.tube([7.6, -7.6, 9, -5, 11, -4], 1.1, 0.3, rock, { lw: 0.3 }); p.inkc([1, -2.6, 6.6, -7.8, 13, -8], 0.36, hot, 2.4); });
    }
    p.at(14, 1, nod, () => {
      if (kind === 'brass') for (const back of [true, false]) {
        // wrench mandibles, opening on the wind-up
        const g = atk ? [6, 24, -4, 0, 4][P.frame] : 4 + br * 3;
        p.at(3.4, back ? -0.6 : 2.6, back ? -g : g, () => {
          p.tube(back ? [0, 0, 5, -6.4, 11.4, -6, 13.6, -1.6] : [0, 0, 5, 4.6, 10.8, 4.4, 13, 0.8], 1.9, 0.9, back ? trim : m.gold, {});
          p.poly(back ? [8, -5.4, 9.6, -2.6, 11, -5.2] : [7.6, 4, 9, 1.6, 10.4, 4.2], back ? trim : m.gold, { line: -1 });
        });
      }
      if (kind === 'comet') { p.tube([1.4, 1, 7, 1.6, 12, -0.4, 15, -4], 2, 0.4, rock, {}); p.inkc([3, 0.8, 8, 1, 12, -1], 0.3, hot, 2.4); }
      const g = r.newGroup(), hm = kind === 'brass' ? m.gold : kind === 'comet' ? rock : cr3;
      p.ell(1.4, 0, 5.6, 5.2, hm, { g });
      if (kind === 'prism') { p.poly([-3, -3, 1, -5.4, 5.4, -3, 1.4, -1.6], cr1, { line: -1, clip: hm, flat: true, level: 3.2 }); }
      else p.ell(0, -3, 2.6, 1.1, hm, { line: -1, level: 3.3 }, -16);
      // feelers
      for (const d of [0, 1]) { const q = sin(ph + d * 90) * 1.2; p.tube([0.6 + d * 2.4, -4, 1 + d * 3, -8.4, 4.4 + d * 3.4, -10.8 + q], 0.45, 0.35, legM, { lw: 0.2 }); p.ell(4.6 + d * 3.4, -11 + q, 0.95, 0.95, kind === 'comet' ? hot : m.glow, { line: kind === 'comet' ? -1 : 0, lw: 0.2 }); }
      const [ex, ey] = p.pt(0.9, -0.5), [e2] = p.pt(5, -0.5);
      if (mood === 'hurt' || mood === 'dead') for (const x of [ex, e2]) r.ellipse(x, ey, 1.8, 1.9, m.eye, { line: -1, level: 3 });
      eyePair(K, P, ex, ey, e2 - ex, 1.65, 1.95, { style: 'white', glow: true, far: 0.8, skin: hm, lid: kind === 'comet' ? 0.4 : 0.05 });
      if (kind !== 'brass') { p.inkc([1.8, 3, 3.6, 3.8, 5.2, 2.8], 0.28, m.ink); p.poly([3, 3.4, 4, 3.5, 3.6, 4.7], m.tooth, { line: -1 }); }
      if (kind === 'prism') { p.shard(4.2, -3, 40, 15, 2.5, cr1); p.shard(1.2, -4, -10, 4.4, 1.5, cr3); }
    });
  });
  // charge: speed lines and a bow wave ahead of the horn
  if (atk && P.frame === 2) {
    const w = r.m(kind === 'prism' ? '#d8f6ff' : kind === 'brass' ? '#fff0c0' : '#ffd09a', { emissive: true, outline: false, rim: false, alpha: 0.55 });
    for (const [y, l] of [[-19, 9], [-11, 13], [-4, 8]]) p.poly([-20, y - 0.6, -20 - l, y, -20, y + 0.6], w, { line: -1, flat: true });
    p.swoosh(17, -11, 14, 0, 134, 3, w);
  }
}
