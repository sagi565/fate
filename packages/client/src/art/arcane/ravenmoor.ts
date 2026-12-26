// Lady Ravenmoor: mistress of the manor. A corseted, veiled aristocrat rising out of a great spider,
// raven-feather mantle on her shoulders, a lace fan in one hand and a yard-long silver needle in the other.
import { moodOf, type MobKit, type MP } from '../mobs';
import { Pen, joint, lerp, sin, cos, stance } from './pen';
import { footOf, spiderLeg, type Gait } from './spider';

export function ravenmoor(K: MobKit, P: MP) {
  const atk = P.anim === 'attack', walk = P.anim === 'walk', e = Math.min(1, P.dead * 1.3);
  stance(K, P, { squash: 0.3, lunge: 0.7, shear: 0.35, dx: -1 });
  const p = new Pen(K), { r, m } = K, mood = moodOf({ ...K, boss: false }, P);
  const ph = P.t * 360, br = P.anim === 'idle' ? sin(ph) : 0, sw = walk ? sin(ph) : 0;
  const by = -14 + (walk ? -Math.abs(sin(ph)) * 1 : br * 0.5) + e * 7;

  const chitin = r.m('#3a2c4c', { spec: true, contrast: 1.15 }), chitinDk = r.m('#241b32');
  const gown = m.prim, gownDk = m.dark, wine = m.sec, gold = r.m('#e4bd62', { spec: true });
  const skin = r.m('#e9dcee', { contrast: 0.75 }), hair = r.m('#ded6ea', { contrast: 0.9 }), hairDk = r.m('#a797bd');
  const lace = r.m('#f2e8f4', { contrast: 0.6, rim: false }), feather = r.m('#2a2440', { spec: true, contrast: 1.3 });
  const red = r.m('#e02848', { spec: true, rim: false }), veil = r.m('#5a4a78', { alpha: 0.88, contrast: 0.8 });
  const steel = r.m('#d6dff0', { spec: true, contrast: 1.2 }), gloss = r.m('#a690cc', { rim: false, contrast: 0.5 });
  const eyeRed = r.m('#ff3a5c', { emissive: true, bloom: false, rim: false });
  const trail = r.m('#ff9ab4', { emissive: true, outline: false, rim: false, alpha: 0.5 });
  const ink = m.ink;

  // ------------------------------------------------------------------ legs
  const G: Gait = { feet: [-25, -14, 12, 25], hips: [-6, -3, 4, 7], raise: atk ? [0.1, 0.62, 0, 0, 0][P.frame] : 0, curl: e * 0.35, reach: atk ? [0, 0, 0.7, 0.4, 0][P.frame] : 0 };
  const row = (back: boolean) => {
    for (const i of [0, 3, 1, 2]) {
      const [fx, fy] = footOf(P, G, i, back, 3.6);
      const k = (i === 0 || i === 3 ? 12 : 14) + (back ? 2 : 0) - (i === 3 ? G.raise * 12 : 0) - e * 3;
      spiderLeg(p, G.hips[i], by, fx, Math.min(-0.2, fy), k, back ? chitinDk : chitin, { r: back ? 1.35 : 1.6, tip: 0.3, band: gold, claw: red }, back ? -0.12 : 0);
    }
  };
  row(true);

  // ------------------------------------------------------------------ great abdomen
  const ax = -14, ay = by - 6 + br * 0.4 - sw * 0.5;
  p.poly([ax - 10, ay + 1, ax - 16.4, ay + 7, ax - 8, ay + 8], chitin, {});
  p.ell(ax, ay, 13.4, 12, chitin, {});
  p.ell(ax - 1, ay + 6.5, 11, 5.5, chitin, { line: -1, clip: chitin, bias: -0.18 });
  // lace overlay with pearl drops
  for (let i = 0; i < 6; i++) {
    const a = -104 + i * 32, x = ax + sin(a) * 10.4, y = ay - cos(a) * 9.4;
    p.ell(x, y, 3.1, 2.9, lace, { line: -1, level: 2, clip: chitin }); p.ell(x - sin(a) * 0.7, y + cos(a) * 0.7, 2.6, 2.4, chitin, { line: -1, clip: lace, level: 2 });
    p.inkc([ax, ay, lerp(ax, x, 0.55) + cos(a) * 0.6, lerp(ay, y, 0.55), x, y], 0.16, lace, 1.8, { clip: chitin });
  }
  p.blob([ax - 7.5, ay - 7, ax - 3.5, ay - 10, ax + 1, ay - 10.4, ax - 1.4, ay - 8.6, ax - 5.6, ay - 5.6], gloss, { line: -1, level: 3.2, flat: true });
  // the hourglass is a set gem
  p.blob([ax - 3.6, ay - 5, ax, ay - 5.8, ax + 3.6, ay - 5, ax + 0.9, ay, ax + 3.6, ay + 5, ax, ay + 5.8, ax - 3.6, ay + 5, ax - 0.9, ay], gold, {}, 4);
  p.blob([ax - 2.6, ay - 4.2, ax, ay - 4.8, ax + 2.6, ay - 4.2, ax + 0.4, ay, ax + 2.6, ay + 4.2, ax, ay + 4.8, ax - 2.6, ay + 4.2, ax - 0.4, ay], red, { line: -1 }, 4);
  p.ink([ax - 1.7, ay - 3.5, ax + 0.8, ay - 3.7], 0.35, red, 4); p.ink([ax - 1.4, ay + 3.6, ax + 0.4, ay + 1.6], 0.28, red, 3.6);

  // ------------------------------------------------------------------ skirt over the spider's shoulders
  p.ell(3, by - 1.6, 9.4, 6.4, chitin, {});
  row(false);
  const s1 = sw * 1.2 + br * 0.5;
  p.blob([0.6, by - 13, 7.6, by - 13, 12.4, by - 5, 15.6 - s1 * 0.3, by + 4, 9, by + 7, 2.4, by + 5.4, -3.6, by + 7, -10.4 - s1, by + 3.4, -5.4, by - 5], gownDk, {});
  for (let i = 0; i < 12; i++) { // lace hem: small overlapping scallops with a stitched edge
    const u = i / 11, x = -9.4 - s1 * 0.8 + u * 24, y = by + 4.4 + Math.sin(u * Math.PI) * 1.8 + (i % 2) * 0.3;
    p.ell(x, y, 1.6, 1.7, lace, { g: r.newGroup(), lw: 0.22 });
    p.ink([x - 0.7, y - 0.1, x, y + 0.7, x + 0.7, y - 0.1], 0.13, hairDk, 1.6);
  }
  p.blob([0.6, by - 13, 7.4, by - 13, 11.4, by - 5, 14 - s1 * 0.3, by + 2.6, 8.4, by + 4.6, 2.4, by + 3, -3.4, by + 4.6, -8.8 - s1, by + 1.8, -4.6, by - 5], gown, {});
  // parted overskirt showing wine silk
  p.blob([4.4, by - 12.6, 6.4, by - 12.6, 10, by - 3, 11 - s1 * 0.3, by + 3, 5.8, by + 3.4, 1.2, by + 3, 2.4, by - 4], wine, { line: -1, clip: gown });
  p.inkc([4.2, by - 12, 2.4, by - 4, 1, by + 3.4], 0.4, gold, 2.8, { clipAny: true }); p.inkc([6.6, by - 12, 9.8, by - 4, 11.2 - s1 * 0.3, by + 3], 0.4, gold, 2.4, { clipAny: true });
  for (const [x0, x1] of [[-1, -5.4], [1.4, -1.6], [8.4, 12.4]]) p.inkc([x0, by - 9, (x0 + x1) / 2 - 0.4, by - 3, x1, by + 3], 0.22, gown, 1, { clip: gown });
  for (let i = 0; i < 3; i++) { const y = by - 6.5 + i * 3.4; p.inkc([3.4 - i * 0.6, y, 6, y + 1, 8.4 + i * 0.8, y], 0.3, wine, 3.2, { clip: wine }); }

  // ------------------------------------------------------------------ the lady herself
  const lean = (atk ? [-2, -10, 14, 11, 4][P.frame] : 0) + (P.anim === 'hit' ? -9 : 0) + sw * 2 + br * 1 + e * 34;
  p.at(4, by - 12, lean, () => {
    const hb = br * 0.3;
    // veil + train of hair behind
    const vs = walk ? 3 + sw * 1.5 : 1 + br;
    p.blob([-3, -24.6, 3, -25, 5, -19, 1, -10, -1 - vs, 2, -4.6 - vs, 6.4, -7 - vs * 1.2, 4.6, -10 - vs * 1.4, 8, -12 - vs * 1.5, 4.6, -15.6 - vs * 1.8, 5.4, -11.4 - vs, -6, -7, -17], veil, {});
    for (let i = 0; i < 4; i++) p.inkc([-1.6 - i * 1.1, -22 + i * 2, -5 - i * 1.4 - vs * 0.5, -10, -7 - i * 2 - vs * 1.4, 3.6 - i * 0.6], 0.14, lace, 2, { clip: veil });
    // standing lace collar
    for (let i = 0; i < 7; i++) { const a = -86 + i * 24; p.poly([-0.4, -10, 1 + sin(a - 11) * 7.6, -12.6 - cos(a - 11) * 7, 1 + sin(a) * 9.8, -12.6 - cos(a) * 9, 1 + sin(a + 11) * 7.6, -12.6 - cos(a + 11) * 7, 2.4, -10], i % 2 ? wine : gownDk, { lw: 0.25 }); p.ell(1 + sin(a) * 9.4, -12.6 - cos(a) * 8.6, 0.6, 0.6, gold, { line: -1, level: 3 }); }

    // far arm + lace fan
    const fa = atk ? [20, -34, -30, -20, 10][P.frame] : 34 + br * 6 + sw * 8;
    const fx = -3.4 + sin(-fa * 0.4 - 24) * 5.4, fy = -8.4 + cos(-fa * 0.4 - 24) * 5.4;
    const hx1 = fx + sin(fa + 48) * -1.4, hy1 = fy - cos(fa) * 3.6;
    p.cap(-3.4, -8.6, fx, fy, 1.5, 1.3, gownDk, {}); p.cap(fx, fy, hx1 - 2.4, hy1 + 0.6, 1.2, 1, gownDk, {});
    p.at(hx1 - 2.8, hy1, -62 - fa * 0.4, () => {
      for (let i = 0; i < 7; i++) { const a = -54 + i * 18; p.poly([0, 0, sin(a - 9) * 7.6, -cos(a - 9) * 7.6, sin(a) * 9, -cos(a) * 9, sin(a + 9) * 7.6, -cos(a + 9) * 7.6], i % 2 ? wine : gown, { lw: 0.22 }); p.ink([0, 0, sin(a) * 7.4, -cos(a) * 7.4], 0.16, gold, 2.6); p.ell(sin(a) * 7.9, -cos(a) * 7.9, 0.5, 0.5, lace, { line: -1, level: 3 }); }
      p.ell(0, 0, 0.9, 0.9, gold, {});
    });
    p.ell(hx1 - 2.6, hy1 + 0.4, 1.3, 1.2, gownDk, { bias: 0.1 });

    // corset bodice
    p.blob([-3.4, 1, -2.8, -3, -4.4, -8.8, 0, -10.6, 4.6, -9, 5, -6, 3.6, -2.6, 4.2, 1, 0.4, 2.2], gown, { vy: 0.4 }, 4);
    p.blob([0.2, -8.4, 3, -8.6, 3.6, -5.4, 2.4, -2, 2.8, 1.4, 0.8, 1.8, 0.2, -2, -0.6, -5.4], wine, { line: -1, clip: gown });
    for (let i = 0; i < 4; i++) p.ink([0.2, -6.4 + i * 1.8, 2.8, -5.5 + i * 1.8], 0.17, gold, 3);
    for (let i = 0; i < 4; i++) p.ink([2.8, -6.4 + i * 1.8, 0.2, -5.5 + i * 1.8], 0.17, gold, 3);
    p.ell(0.6, 1.4, 4.2, 1, gold, { lw: 0.25 });
    // décolletage, neck, locket
    p.blob([-2.8, -9.4, 0.6, -10.8, 4.2, -9.4, 3.2, -7.6, 0.8, -7, -1.6, -7.6], skin, { lw: 0.25 });
    p.cap(0.9, -9.6, 1.2, -13, 1.5, 1.4, skin, { line: -1 });
    p.ell(1, -11.2, 1.7, 0.55, ink, { line: -1, level: 1.6 }); p.ell(1.4, -9.4, 0.95, 1.1, gold, { lw: 0.25 }); p.ell(1.4, -9.4, 0.5, 0.6, red, { line: -1, level: 3 });

    // ---------------------------------------------------------------- head
    const tilt = mood === 'hurt' ? -14 : atk ? 0 : -3 + br * 1.5;
    p.at(1.4, -16.6 + hb, tilt - lean * 0.45 + e * 20, () => {
      // hair mass, towering updo
      p.blob([-6, 2.4, -7, -2.4, -4.8, -7, 0, -8.6, 5, -7, 6.2, -3, 4, -1, -2, 3.6], hair, { vy: 1 });
      p.blob([-4.4, -5.4, -5.4, -10, -2.6, -13.6, 1.4, -13.8, 4.4, -10.8, 4.4, -6.4, 0, -4.6], hair, { vy: 1 });
      for (const q of [[-4.4, -8.6, -1, -11.4, 3.4, -10.6], [-4, -6.4, 0, -8.8, 4.2, -8], [-2, -13, 1.4, -12.6, 3.8, -10.4]]) p.inkc(q, 0.24, hairDk, 1.6);
      p.tube([-5.4, 0, -7, 3, -5.4, 6, -6.8, 9.2], 1.2, 0.5, hair, {}); // ringlet
      for (let i = 0; i < 3; i++) p.ink([-7 + i * 0.5, 2 + i * 2.2, -5.2 + i * 0.1, 3 + i * 2.2], 0.2, hairDk, 1.6);
      // face
      const g = r.newGroup();
      p.ell(0.7, 0, 5.1, 4.9, skin, { g }); p.blob([-3, 1, 1.6, 0, 5.2, 0.8, 4.4, 3.6, 2, 5.6, -0.8, 4.4], skin, { g });
      p.ell(-1.4, 2.4, 1.3, 0.7, m.blush, { line: -1, level: 2.6, clip: skin }); p.ell(4.4, 2.3, 0.9, 0.6, m.blush, { line: -1, level: 2.6, clip: skin });
      // eyes: heavy lids, long lashes, two extra spider eyes on the brow
      for (const k of [0, 1]) {
        const x = k ? 3.9 : 0.2, w = k ? 1.1 : 1.35;
        if (mood === 'hurt' || mood === 'dead') { const d = k ? -1 : 1; p.ink(mood === 'dead' ? [x - w, 0.6, x, 1.1, x + w, 0.6] : [x - w * d, -0.6, x + w * d * 0.6, 0.4, x - w * d, 1.3], 0.3, ink); continue; }
        p.ell(x, 0.3, w + 0.25, 1.75, ink, { line: -1, level: 1 }); p.ell(x, 0.4, w, 1.5, m.eye, { line: -1, level: 3 });
        p.ell(x + 0.3, 0.55, w * 0.72, 1.2, eyeRed, { line: -1, clip: m.eye }); p.ell(x + 0.35, 0.6, 0.24, 0.95, ink, { line: -1, level: 0.6 });
        p.ell(x - 0.2, 0, 0.34, 0.34, m.eye, { line: -1, level: 4 });
        const s = (k ? -1 : 1) * (mood === 'angry' ? 0.75 : 0.35);
        p.poly([x - w - 0.5, -1.9, x + w + 0.5, -1.9, x + w + 0.3, -0.5 + s, x - w - 0.3, -0.5 - s], skin, { line: -1, clipAny: true });
        p.cap(x - w - 0.2, -0.5 - s, x + w + 0.1, -0.5 + s, 0.27, 0.27, ink, { line: -1, level: 1 });
        p.ink(k ? [x + w, -0.6 - s * 0.4, x + w + 1, -1.5] : [x - w, -0.6 - s * 0.6, x - w - 1.1, -1.4], 0.22, ink);
        p.ink([x - w * 0.8, -2.2 - s, x + w * 0.8, -2.2 + s], 0.2, hairDk, 0.8);
        p.ell(k ? 3.3 : 1.2, -3.2, 0.45, 0.55, eyeRed, { line: -1 });
      }
      // painted lips / beauty mark / scream
      if (P.atk > 0.4) { p.ell(2.3, 3.2, 1.2, 1.3, red, { line: -1, level: 1.6 }); p.ell(2.3, 3.3, 0.8, 0.9, ink, { line: -1, level: 1 }); p.poly([1.6, 2.5, 2.1, 2.5, 1.8, 3.4], m.tooth, { line: -1 }); p.poly([2.6, 2.5, 3.1, 2.5, 2.8, 3.4], m.tooth, { line: -1 }); }
      else { p.ell(2.3, 3.1, 0.95, 0.42, red, { line: -1, level: 2 }); p.ink([1.4, 3.05, 2.3, 3.2, 3.2, 2.95], 0.12, ink); }
      p.ell(-0.2, 3.6, 0.22, 0.22, ink, { line: -1 });
      // hair framing + black tiara with a blood gem
      p.blob([-5.2, 2.6, -5.8, -2.6, -2.6, -5.8, 2, -5.6, 5.8, -3.6, 4.6, -3.4, 1.6, -4, -1.8, -2.6, -3.4, 1], hair, { g: r.newGroup(), lw: 0.3 });
      p.inkc([-4.6, -1, -2.4, -4.2, 1.6, -4.9], 0.22, hair, 3.4);
      p.tube([-4.8, -5.2, 0.6, -7.3, 5.6, -5.2], 0.6, 0.6, gold, { lw: 0.25 });
      for (let i = 0; i < 5; i++) { const x = -3.8 + i * 2.2, h = [2.6, 3.8, 5.2, 3.8, 2.6][i], y = -6.6 + Math.abs(i - 2) * 0.55; p.poly([x - 0.8, y + 0.4, x + 0.8, y + 0.4, x + (i - 2) * 0.35, y - h], ink, { bias: 0.2, lw: 0.2 }); p.ell(x + (i - 2) * 0.35, y - h, 0.4, 0.4, gold, { line: -1, level: 3 }); }
      p.ell(0.7, -7.2, 0.95, 1.15, red, { lw: 0.25 }); p.ell(0.4, -7.6, 0.3, 0.3, m.eye, { line: -1, level: 4 });
      // half veil across the brow
      for (let i = 0; i < 4; i++) { p.ink([-4.4 + i * 2.6, -5.6, -2.6 + i * 2.6, -2.4], 0.1, gownDk, 2, { clipAny: true }); p.ink([-1.8 + i * 2.6, -5.6, -3.6 + i * 2.6, -2.4], 0.1, gownDk, 2, { clipAny: true }); }
      p.inkc([-4.6, -2.6, 1.4, -2.2, 6.2, -3], 0.2, gownDk, 2, { clipAny: true });
    });

    // ---------------------------------------------------------------- raven-feather mantle
    const mantle = (x: number, y: number, d: number) => {
      for (let i = 0; i < 5; i++) { const a = d * (72 + i * 22); p.blob([x, y, x + sin(a - 14) * 3.4, y - cos(a - 14) * 3.4, x + sin(a) * (6.4 - Math.abs(i - 2) * 0.5), y - cos(a) * (6.4 - Math.abs(i - 2) * 0.5), x + sin(a + 14) * 3.4, y - cos(a + 14) * 3.4], feather, { g: r.newGroup(), lw: 0.25 }, 3); p.ink([x, y, x + sin(a) * 4.8, y - cos(a) * 4.8], 0.14, feather, 3.2); }
      p.ell(x, y, 1.6, 1.4, feather, { bias: 0.15 });
    };
    mantle(-3.8, -9.4, -1);

    // near arm + silver needle
    const sx = 4.2, sy = -8.6;
    const [tx, ty, w] = atk ? [[9, -8, -10], [12.4, -17.5, -34], [16.4, -8, 92], [14.6, -5, 104], [11, -6, 50]][P.frame] : P.anim === 'hit' ? [9.6, -14, 10] : [9.6 + sw, -4 + br * 0.6 + e * 5, 22 + sw * 6 + br * 3 + e * 50];
    const [ex, ey] = joint(sx, sy, tx, ty, 6.4, 6.4, 1);
    if (atk && P.frame === 2) p.swoosh(3, -8, 25, -24, 90, 5.5, trail);
    p.at(tx, ty, w - lean * 0.7, () => {
      p.inkc([0, 2, -2.4, 5.4, 1.4, 8.4, -1.6, 12], 0.24, red, 2.4); // crimson thread
      p.poly([-0.75, 3.6, 0.75, 3.6, 0.55, -13, 0, -18.6, -0.55, -13], steel, {});
      p.ink([-0.2, 2, -0.1, -15], 0.16, steel, 4);
      p.ell(0, 4.2, 0.95, 2.1, steel, {}); p.ell(0, 4.6, 0.3, 1.1, red, { line: -1, level: 1 });
      p.ell(0, -1.8, 2.4, 0.8, gold, {});
    });
    const ag = r.newGroup();
    p.cap(sx, sy, ex, ey, 1.6, 1.3, gownDk, { g: ag, bias: 0.12 }); p.cap(ex, ey, tx, ty, 1.35, 1.05, gownDk, { g: ag, bias: 0.12 });
    for (let i = 0; i < 3; i++) p.ell(ex, ey + 0.4 + i * 0.7, 2 - i * 0.2, 1.1, lace, { g: r.newGroup(), lw: 0.22 });
    p.ell(tx, ty, 1.5, 1.35, gownDk, { bias: 0.16 }); p.ell(tx + 0.3, ty - 0.2, 0.45, 0.45, red, { line: -1, level: 3 });
    mantle(4.8, -9.4, 1);
  });
}
