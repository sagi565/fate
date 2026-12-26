// The Grand Regulator: a colossal clockwork judge. The head is a clock whose hands make a stern moustache,
// the wig is coiled spring curls, and the open robe shows the pendulum that keeps the Foundry's time.
// Right hand: the gavel. Left hand: the scales.
import { moodOf, type MobKit, type MP } from '../mobs';
import { Pen, joint, lerp, sin, cos, stance } from './pen';

export function regulator(K: MobKit, P: MP) {
  const atk = P.anim === 'attack', walk = P.anim === 'walk', e = Math.min(1, P.dead * 1.2);
  stance(K, P, { squash: 0.22, lunge: 0.6, shear: 0.3 });
  const p = new Pen(K), { r, m } = K, mood = moodOf({ ...K, boss: false }, P), fr = P.frame;
  const ph = P.t * 360, br = P.anim === 'idle' ? sin(ph) : 0, sw = walk ? sin(ph) : 0;
  const brass = m.prim, robe = m.sec, teal = m.acc;
  const robeDk = r.m('#331a2c'), gold = r.m('#f0c25a', { spec: true, contrast: 1.15 }), wood = r.m('#7c4a2e', { spec: true }), woodDk = r.m('#4b2b20');
  const glass = r.m('#1b2c3e', { rim: false, contrast: 0.7 }), ivory = r.m('#fbf0d6', { rim: false, contrast: 0.7 }), wig = r.m('#ece4d6', { contrast: 1.05 }), wigDk = r.m('#a99c94');
  const steel = r.m('#b6c2d2', { spec: true, contrast: 1.2 }), ink = r.m('#241722', { rim: false }), ruby = r.m('#e0344a', { spec: true, rim: false });
  const eyeGlow = r.m('#ffb03a', { emissive: true, rim: false, outline: false });
  const trail = r.m('#ffe3a0', { emissive: true, outline: false, rim: false, alpha: 0.5 });
  const up = (walk ? -Math.abs(sin(ph)) * 1.4 + 1 : br * 0.4) + e * 3.6;
  const lean = (atk ? [-2, -7, 8, 6, 2][fr] : 0) + sw * 2.4 + (P.anim === 'hit' ? -5 : 0) + e * 12;

  // ------------------------------------------------------------------ claw-and-ball feet
  const foot = (side: number, back: boolean) => {
    const phase = ph + (back ? 180 : 0), lift = walk ? Math.max(0, cos(phase)) * 3.4 : 0, x = side * 7.6 + 1 + (walk ? sin(phase) * 3.6 : 0);
    p.cap(side * 6.4, -12 + up, x, -5 - lift, 2.6, 2.2, steel, { bias: back ? -0.2 : 0 });
    p.ell(x + 1.2, -2.7 - lift, 3.5, 2.7, back ? woodDk : wood, {});
    for (let i = 0; i < 3; i++) p.tube([x - 1.6 + i * 1.8, -6 - lift, x - 3.4 + i * 3.4, -4.4 - lift, x - 3 + i * 4, -0.8 - lift], 1.3, 0.5, brass, { bias: back ? -0.15 : 0, lw: 0.3 });
    p.ell(x, -6.4 - lift, 3.6, 1.7, gold, { bias: back ? -0.15 : 0 });
  };
  foot(-1, true);
  foot(1, false);

  p.at(0, -9 + up, lean, () => {
    // everything in here is measured from the hem (y = 0) upward
    // ------------------------------------------------------------ back of the robe + far arm with the scales
    const s1 = sw * 1.6 + br * 0.5;
    p.blob([-9, -26, 9, -26, 14, -12, 16 - s1 * 0.4, 1.6, 0, 3.6, -16.5 - s1, 1.6, -14.5, -12], robeDk, {});
    const fa = atk ? [[-15, -23], [-16, -26], [-19, -21], [-18.5, -21], [-16, -22]][fr] : [-15.6, -22 + br * 0.8 + sw];
    const [ex, ey] = joint(-10, -24, fa[0], fa[1], 7.4, 7, 1);
    p.cap(-10, -24, ex, ey, 3.4, 3.4, robeDk, {}); p.cap(ex, ey, fa[0], fa[1], 3.4, 4, robeDk, {}); p.ell(fa[0], fa[1], 2.4, 2.3, brass, {});
    p.at(fa[0] - 0.4, fa[1] - 1.4, -lean, () => { // scales of justice
      const tip = (atk ? [6, 16, -22, -14, 4][fr] : br * 9 + sw * 13) + (P.anim === 'hit' ? 18 : 0);
      p.cap(0, 1.4, 0, -9.4, 0.7, 0.6, gold, {}); p.ell(0, -10.2, 1.1, 1.2, gold, {});
      const L: [number, number] = [-8.4 * cos(tip), -8.4 - 8.4 * sin(tip)], R: [number, number] = [8.4 * cos(tip), -8.4 + 8.4 * sin(tip)];
      p.tube([L[0], L[1], 0, -9.4, R[0], R[1]], 0.6, 0.6, gold, {});
      for (const [x, y] of [L, R]) { p.ink([x, y, x - 3, y + 7], 0.16, gold, 2); p.ink([x, y, x + 3, y + 7], 0.16, gold, 2); p.blob([x - 3.9, y + 7, x, y + 6.6, x + 3.9, y + 7, x + 2, y + 9.4, x - 2, y + 9.4], gold, {}); }
      p.gear(L[0], L[1] + 5.4, 2, 6, fr * 20, teal, woodDk, { lw: 0.25 });
      p.ell(R[0], R[1] + 5.8, 1.5, 1.6, ruby, { lw: 0.25 });
    });

    // ------------------------------------------------------------ clock-case torso with the pendulum
    p.poly([-7.6, -26, 7.8, -26, 9.2, 2, -9, 2], wood, { vy: 0.2 });
    p.poly([-5.2, -23.4, 6, -23.4, 6.8, -1.4, -6, -1.4], gold, {}); p.poly([-4.2, -22.4, 5, -22.4, 5.8, -2.4, -5, -2.4], glass, { line: 0 });
    const back2 = P.t * (walk ? 120 : 40);
    p.gear(-1.6, -19.4, 3, 9, back2, brass, glass, { line: -1, clipAny: true }); p.gear(3, -17.4, 2.4, 8, -back2 * 1.2, teal, glass, { line: -1, clipAny: true });
    const sway = P.dead ? 0 : (walk ? sin(ph) : atk ? [0.4, 1, -1, -0.5, 0][fr] : sin(ph)) * 15;
    p.at(0.4, -19.4, sway, () => { p.cap(0, 0, 0, 12, 0.42, 0.42, gold, { line: -1, clipAny: true }); p.ell(0, 12.6, 3.2, 3.2, gold, { lw: 0.3 }); p.ell(0, 12.6, 1.9, 1.9, m.glow, { line: 0 }); p.ell(-0.6, 12, 0.7, 0.7, m.core, { line: -1 }); });
    p.poly([-4.2, -8, 1, -16, 4, -16, -4.2, -4], glass, { line: -1, clip: glass, level: 3, flat: true }); // glass glare

    // ------------------------------------------------------------ robe fronts, stole and hem
    p.blob([-10.6, -27, -4.4, -26.6, -5.4, -14, -5.6, -4, -6.6, 2.6, -13, 3.4, -17.6 - s1, 1.4, -15, -12], robe, { vy: 0.5 });
    p.blob([4.8, -26.6, 10.4, -27, 14.4, -12, 17.4 - s1 * 0.5, 1.4, 13, 3.4, 7, 2.6, 6.2, -4, 6.2, -14], robe, { vy: 0.5 });
    for (const q of [[-9, -20, -11, -9, -12.6 - s1 * 0.6, 2], [-12, -16, -14, -7, -15.4 - s1 * 0.8, 1], [9.4, -20, 11, -9, 12 - s1 * 0.4, 2]]) p.inkc(q, 0.3, robeDk, 1.4, { clip: robe });
    p.inkc([-4.6, -26.4, -5.5, -14, -5.8, -4, -6.8, 2.4], 0.8, gold, 2.6, { clipAny: true }); p.inkc([5, -26.4, 6.3, -14, 6.4, -4, 7.2, 2.4], 0.8, gold, 2.4, { clipAny: true });
    p.inkc([-17 - s1, 0.6, -12, 2.4, -6.8, 1.8], 0.6, gold, 2.6, { clip: robe }); p.inkc([7, 1.8, 12.4, 2.4, 16.8 - s1 * 0.5, 0.6], 0.6, gold, 2.4, { clip: robe });
    for (const y of [-11, -6]) for (const d of [-1, 1]) p.stud(d * 8.4 + 0.5, y, 0.7, gold);
    // judge's bands
    p.poly([-2.6, -28, 0.7, -28, 0.1, -20.6, -3.8, -21], ivory, { lw: 0.3 }); p.poly([0.7, -28, 4, -28, 5, -21, 1.2, -20.6], ivory, { lw: 0.3 });

    // ------------------------------------------------------------ gear mantle
    p.gear(-10.4, -26, 5.6, 9, 8 + sw * 14, brass, woodDk);
    p.blob([-10.4, -28.4, -4, -30.6, 5, -30.6, 10.6, -28.4, 9, -25.4, 0.4, -26.6, -8.6, -25.4], robe, {}); p.inkc([-9, -26, 0.4, -27.2, 9.2, -26], 0.55, gold, 2.8, { clipAny: true });

    // ------------------------------------------------------------ clock head
    const nod = (atk ? [-3, -8, 7, 5, 0][fr] : br * 1.4 - sw * 2) + (P.anim === 'hit' ? -10 : 0) + e * 16;
    p.at(0.6, -30, nod, () => {
      const cy = -8.6;
      // wig, back fall + bow
      p.blob([-9.4, cy - 4, -6, cy - 10, 1, cy - 12, 8, cy - 9.6, 10.6, cy - 3, 8.4, -1, -8, -0.4], wigDk, {});
      const curls = (x: number, n: number, d: number, q: number) => { for (let i = n - 1; i >= 0; i--) { const y = cy - 3.4 + i * 4, X = x + d * (i * 0.55); p.ell(X, y, q, 2.5, wig, {}); p.ell(X + d * 0.2, y, q * 0.56, 1.35, wig, { line: 0, lw: 0.28 }); p.ell(X + d * 0.2, y, q * 0.22, 0.55, wigDk, { line: -1, level: 1 }); } };
      curls(9.6, 4, 1, 2.9);
      // dial
      p.ell(0.6, cy, 9.2, 9.2, gold, {}); p.ell(0.6, cy, 7.8, 7.8, ivory, { line: 0 });
      p.ell(0.6, cy + 4, 6.4, 3.4, ivory, { line: -1, clip: ivory, bias: -0.14 });
      for (let i = 0; i < 12; i++) { const a = i * 30, q = i % 3 ? 0.24 : 0.42, l = i % 3 ? 6.1 : 5.7; p.ink([0.6 + sin(a) * 7.2, cy - cos(a) * 7.2, 0.6 + sin(a) * l, cy - cos(a) * l], q, ink); }
      // eyes: amber jewels under stern brass lids
      for (const k of [0, 1]) {
        const x = k ? 3.7 : -2, w = k ? 1.75 : 2, y = cy - 2;
        if (mood === 'dead') { p.ink([x - 1.2, y - 1.1, x + 1.2, y + 1.1], 0.36, ink); p.ink([x - 1.2, y + 1.1, x + 1.2, y - 1.1], 0.36, ink); continue; }
        if (mood === 'hurt') { const d = k ? -1 : 1; p.ink([x - 1.4 * d, y - 1.3, x + d, y, x - 1.4 * d, y + 1.3], 0.36, ink); continue; }
        p.ell(x, y, w + 0.3, 1.9, ink, { line: -1, level: 1 }); p.ell(x, y + 0.1, w, 1.6, eyeGlow, { line: -1, clip: ink }); p.ell(x + 0.3, y + 0.2, 0.62, 0.9, ink, { line: -1, level: 1 }); p.ell(x - 0.4, y - 0.3, 0.42, 0.42, m.core, { line: -1 });
        const s = (k ? -1 : 1) * (mood === 'angry' ? 1.15 : 0.65);
        p.poly([x - w - 0.9, y - 2.9, x + w + 0.9, y - 2.9, x + w + 0.7, y - 0.7 + s, x - w - 0.7, y - 0.7 - s], brass, { lw: 0.3 });
      }
      // the hands: twenty past eight reads as a moustache; they spin when sentence is passed
      const spin = atk ? [0, -40, 150, 260, 330][fr] : walk ? 0 : br * 3;
      for (const [a, l] of [[-112 + spin, 5.6], [112 + spin * (atk ? 1.6 : -1), 5]] as const) p.at(0.9, cy + 1.6, a, () => { p.blob([-0.5, 0, -1.25, -l * 0.45, 0, -l, 1.25, -l * 0.45, 0.5, 0], ink, { bias: 0.18, lw: 0.2 }); });
      p.ell(0.9, cy + 1.6, 1.3, 1.3, gold, { lw: 0.25 }); p.ell(0.9, cy + 1.6, 0.5, 0.5, ruby, { line: -1, level: 3 });
      p.inkc(P.atk > 0.4 ? [-0.6, cy + 5.6, 0.9, cy + 4.8, 2.4, cy + 5.6] : [-0.6, cy + 5.4, 0.9, cy + 5, 2.4, cy + 5.4], 0.32, ink);
      p.inkc([-5.4, cy - 3, -4, cy - 5.6, -1.6, cy - 6.9], 0.4, m.eye, 4);
      // wig front: centre parting, two sweeping rolls
      p.blob([-9.8, cy - 1, -9.6, cy - 7, -5.6, cy - 11.6, -0.4, cy - 12.6, 1, cy - 9.8, -3, cy - 8.8, -6.4, cy - 5, -7, cy - 1], wig, { vy: 1 });
      p.blob([10.4, cy - 2, 9.8, cy - 7.4, 6.4, cy - 11.4, 1.8, cy - 12.6, 1, cy - 9.8, 4.4, cy - 8.8, 7.4, cy - 5.6, 8, cy - 2], wig, { vy: 1 });
      for (const q of [[-8.4, cy - 2.4, -7.4, cy - 7, -2, cy - 10.8], [9, cy - 3.4, 7.6, cy - 7.8, 3.2, cy - 10.8]]) p.inkc(q, 0.24, wigDk, 1.4);
      curls(-8.6, 4, -1, 3.1);
      // finial: a small gilt hourglass instead of a crown
      p.ell(1, cy - 12.7, 2.6, 0.8, gold, {}); p.poly([-0.6, cy - 13.2, 2.6, cy - 13.2, 1.25, cy - 15.2, 2.6, cy - 17.2, -0.6, cy - 17.2, 0.75, cy - 15.2], m.glow, { line: 0, lw: 0.2 }); p.ell(1, cy - 17.4, 2.2, 0.7, gold, {});
    });

    // ------------------------------------------------------------ near arm + gavel
    const [hx, hy, ga] = atk ? [[17, -16, -10], [18.5, -33, -26], [20, -14, 96], [19.5, -12, 100], [17, -14, 40]][fr] : P.anim === 'hit' ? [18, -20, 0] : [17 + sw * 0.6, -14 + br * 0.6 - sw * 1.4 + e * 6, 14 + sw * 5 + br * 2 + e * 60];
    const [kx, ky] = joint(10, -24.6, hx, hy, 9, 8.6, 1);
    if (atk && fr === 2) p.swoosh(9, -20, 25, -34, 106, 6.5, trail);
    p.at(hx, hy, ga, () => {
      p.cap(0, 5, 0, -12, 0.95, 0.95, wood, {}); p.ell(0, 5.6, 1.6, 1.4, gold, {}); p.ell(0, -8.6, 1.6, 0.9, gold, {});
      const y = -14.4;
      p.rect(-7.6, y - 4.2, 15.2, 8.4, wood, { hw: 30, vy: 1 });
      p.rect(-7.6, y - 4.2, 15.2, 2.2, wood, { line: -1, clip: wood, level: 3 }); p.rect(-7.6, y + 2, 15.2, 2.2, wood, { line: -1, clip: wood, level: 1.2 });
      for (const d of [-1, 1]) { p.rect(d * 7.2 - 1.5, y - 5, 3, 10, gold, { hw: 6 }); p.rect(d * 2.8 - 0.6, y - 4.3, 1.2, 8.6, gold, { lw: 0.25 }); }
      p.ell(0, y, 1.7, 1.7, m.glow, { line: 0 }); p.ell(-0.4, y - 0.5, 0.6, 0.6, m.core, { line: -1 });
    });
    const g = r.newGroup();
    p.cap(10, -24.6, kx, ky, 4, 3.8, robe, { g }); p.cap(kx, ky, lerp(kx, hx, 0.82), lerp(ky, hy, 0.82), 3.8, 4.8, robe, { g });
    p.cap(lerp(kx, hx, 0.8), lerp(ky, hy, 0.8), lerp(kx, hx, 0.86), lerp(ky, hy, 0.86), 4.9, 4.9, gold, { lw: 0.35 });
    const fg = r.newGroup(); p.ell(hx, hy, 2.9, 2.7, brass, { g: fg });
    for (let i = 0; i < 3; i++) p.ell(hx + 1.5, hy - 1.7 + i * 1.7, 1.4, 1, brass, { g: r.newGroup(), lw: 0.25 });
    p.gear(10.2, -26, 5, 9, -sw * 14, brass, woodDk); p.stud(10.2, -26, 1.1, gold);
  });
  if (atk && fr === 2) for (const [x, q] of [[35, 5], [27, 2.6]] as const) p.star(x, -6 - q, q, r.m('#ffe7a8', { emissive: true, outline: false, rim: false }));
}
