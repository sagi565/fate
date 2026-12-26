// Mimic rig: a hinged box that is all mouth. It hops with the lid clapping, clamps shut to coil,
// then throws the lid wide and lashes its tongue.
//   manor_mimic   brass-bound heirloom chest with claw feet, velvet gullet and a guttering candle
//   geode_mimic   a cracked geode whose crystal lining is the teeth
import { moodOf, type MobKit, type MP } from '../mobs';
import { Pen, lerp, sin, cos, stance } from './pen';

export function mimic(K: MobKit, P: MP) {
  const geode = K.id === 'geode_mimic', atk = P.anim === 'attack', walk = P.anim === 'walk', f = P.frame, e = Math.min(1, P.dead * 1.4);
  stance(K, P, { squash: geode ? 0.7 : 0.9, dx: atk ? [-3, -5, -4, -4, -3][f] : -2 });
  const p = new Pen(K), { r, m } = K, mood = moodOf(K, P);
  const ph = P.t * 360, br = P.anim === 'idle' ? sin(ph) : 0;
  const hop = walk ? Math.max(0, sin(ph)) * 8 : atk ? [0, 0, 4, 1, 0][f] : 0;
  const open = P.dead ? 22 + e * 62 : walk ? [24, 36, 44, 30, 14, 18][f] : atk ? [16, 5, 60, 52, 30][f] : P.anim === 'hit' ? 40 : [31, 33, 37, 34][f];
  const tip = (walk ? [-4, -9, 2, 9, 3, 0][f] : atk ? [-3, -8, 7, 4, 0][f] : br * 0.8) + (P.anim === 'hit' ? -9 : 0);
  const by = -4 - hop;

  const wood = m.prim, woodDk = m.dark, gold = r.m(geode ? '#8f86a8' : '#e2ae4a', { spec: true, contrast: 1.15 });
  const gullet = r.m(geode ? '#2a1450' : '#3a0f26', { rim: false }), velvet = r.m(geode ? '#5a2f9a' : '#8e2450', { rim: false });
  const tongue = r.m(geode ? '#e070f0' : '#f0688a', { spec: true, rim: false }), tongueDk = r.m(geode ? '#a040c8' : '#c03a62', { rim: false });
  const tooth = r.m('#fbf3df', { rim: false, contrast: 0.7 }), c1 = r.m('#b070ff', { spec: true, contrast: 1.2 }), c2 = r.m('#ff9af0', { spec: true, contrast: 1.15 }), c3 = r.m('#7fd8ff', { spec: true, contrast: 1.15 });
  const flame = r.m('#ffb84a', { emissive: true, outline: false, rim: false }), web = r.m('#e6e2ee', { rim: false, contrast: 0.5 });
  const HX = -13, HY = -13; // hinge

  // ------------------------------------------------------------------ feet dangle in the air, splay on landing
  const foot = (x: number, back: boolean) => {
    const d = hop * 0.28, y = by + 1.5 + d, sp = walk ? sin(ph + (back ? 60 : 0)) * 1.6 : 0;
    if (geode) { p.blob([x - 3.4 + sp, y - 3, x + sp, y - 4.4, x + 3.8 + sp, y - 3, x + 4.2 + sp, y + 2.4, x - 3.8 + sp, y + 2.4], back ? woodDk : wood, { vy: 1 }); if (!back) for (let i = 0; i < 3; i++) p.ell(x + 0.6 + i * 1.5 + sp, y + 1.8, 0.9, 0.8, c1, { lw: 0.2 }); return; }
    p.tube([x, y - 4.4, x - 1.4 + sp, y - 1.6, x + sp, y + 0.8], 2, 1.5, gold, { bias: back ? -0.2 : 0 });
    for (let i = 0; i < 3; i++) p.tube([x - 0.6 + i * 0.9 + sp, y + 0.6, x + 0.6 + i * 1.5 + sp, y + 0.4, x + 0.8 + i * 1.8 + sp, y + 2.2], 0.95, 0.35, gold, { bias: back ? -0.2 : 0, lw: 0.25 });
  };
  foot(-7, true); foot(11, true);

  p.at(0, by, tip, () => {
    const lidP = (x: number, y: number): [number, number] => [HX + x * cos(open) + y * sin(open), HY - x * sin(open) + y * cos(open)];
    const [fx, fy] = lidP(26, 0), [mx, my] = lidP(13, -1);
    // ---------------------------------------------------------------- the throat between lid and box
    p.poly([HX, HY + 2, HX, HY - 1, mx, my, fx, fy, (fx + 13) / 2 - 1.6, (fy - 13) / 2, 13, -11, 0, -10], gullet, { flat: true, level: 1.6 });
    const inner = (u: number, v: number): [number, number] => { const a = lidP(26 * u, 0), b: [number, number] = [HX + 26 * u, HY]; return [lerp(a[0], b[0], v), lerp(a[1], b[1], v)]; };
    p.blob([...inner(0.2, 0.3), ...inner(0.6, 0.12), ...inner(0.86, 0.2), ...inner(0.7, 0.4), ...inner(0.3, 0.6)], velvet, { line: -1, clip: gullet, flat: true, level: 1.6 });

    // back row of teeth
    if (open > 14) for (let i = 0; i < 4; i++) { const u = 0.42 + i * 0.15, [x, y] = inner(u, 1); if (geode) p.shard(x, y + 1, -8 + i * 6, 3.4 + (i % 2) * 1.4, 1.4, i % 2 ? c1 : c3); }

    // ---------------------------------------------------------------- eyes glimmer in the dark
    const eyeV = Math.min(1, open / 24);
    for (const k of [0, 1]) {
      const [x, y] = inner(k ? 0.72 : 0.46, atk ? 0.36 : 0.46), w = (k ? 2.2 : 2.6) * lerp(0.75, 1, eyeV), h = Math.min(3.1, 26 * (k ? 0.72 : 0.46) * sin(open) * 0.44);
      if (h < 0.5) continue;
      if (mood === 'dead') { p.ink([x - 1.6, y - 1.6, x + 1.6, y + 1.6], 0.5, m.glow, 1.6); p.ink([x - 1.6, y + 1.6, x + 1.6, y - 1.6], 0.5, m.glow, 1.6); continue; }
      if (mood === 'hurt') { const d = k ? -1 : 1; p.ink([x - 1.7 * d, y - 1.6, x + 1.2 * d, y, x - 1.7 * d, y + 1.6], 0.5, m.glow, 2); continue; }
      p.ell(x, y, w, h, m.glow, { line: -1 }); p.ell(x + 0.4, y + 0.2, w * 0.36, h * 0.72, m.ink, { line: -1, level: 1 }); p.ell(x - w * 0.35, y - h * 0.4, w * 0.24, h * 0.22, m.eye, { line: -1, level: 4 });
      const s = (k ? -1 : 1) * h * 0.38;
      p.poly([x - w - 0.4, y - h - 0.8, x + w + 0.4, y - h - 0.8, x + w + 0.4, y - h * 0.62 + s, x - w - 0.4, y - h * 0.62 - s], gullet, { line: -1, flat: true, level: 1.6 });
    }

    // ---------------------------------------------------------------- tongue
    const T = (pts: number[], q0: number, q1: number) => {
      p.tube(pts, q0, q1, tongue, {});
      p.inkc(pts.map((v, i) => (i % 2 ? v + 0.3 : v)), 0.28, tongueDk, 1.6, { clip: tongue });
      p.inkc(pts.map((v, i) => (i % 2 ? v - q1 * 0.6 : v)), 0.26, tongue, 4, { clip: tongue });
    };
    if (atk && (f === 2 || f === 3)) {
      const L = f === 2 ? 1 : 0.8;
      T([2, -11, 13, -14.4, 13 + 7 * L, -17.4, 13 + 14 * L, -14.4, 13 + 19 * L, -9, 13 + 23 * L, -8, 13 + 25.4 * L, -10.4, 13 + 24.4 * L, -13.4], 3, 1.9);
      if (geode) for (let i = 0; i < 4; i++) p.shard(16 + i * 5 * L, [-16.6, -18.2, -16.4, -11.8][i], [-10, 4, 24, 40][i], 4, 1.1, i % 2 ? c2 : c3);
      else for (const [x, y] of [[13 + 10 * L, -10.4], [13 + 18 * L, -5.8]]) p.ell(x, y, 0.8, 1.1, m.shine, { line: -1, level: 3 });
    } else if (P.dead) T([0, -11, 10, -13.4, 16, -10, 18, -3, 21 + e * 3, 0.6], 2.8, 2.2);
    else if (!(atk && f === 1)) { const s = walk ? sin(ph) * 3 : br; T([0, -11, 9, -13.6, 15, -11.6, 17.4 - s * 0.4, -6.6 - s, 16.4 + s * 0.5, -3 - s], 2.9, 2.1); }

    // ---------------------------------------------------------------- box / lower shell
    if (geode) {
      p.blob([-14.6, -13, -15.8, -7, -11.6, -0.8, -3, 1.6, 7, 1.2, 13.6, -2.4, 15.4, -8, 13.6, -12.6, 4, -11, -6, -11.4], wood, { vy: 1 }, 3);
      p.poly([-14.8, -11, -9, -9.4, -11, -3, -15, -6.4], wood, { line: -1, clip: wood, bias: 0.14 }); p.poly([-9, -9.4, 0, -10, -2, -3.4, -11, -3], wood, { line: -1, clip: wood, bias: 0.05 }); p.poly([4, -9.6, 14, -11, 13, -3, 5, -1.6], wood, { line: -1, clip: wood, bias: -0.12 });
      p.tube([-14.4, -12.6, -5, -11, 5, -10.8, 13.8, -12.2], 1.5, 1.5, gold, { clipAny: true, lw: 0.25 });
      p.ink([-6, -8.6, -4.4, -5.6, -5.4, -3, -4, -0.8], 0.4, m.glow, 2.4); p.ink([8.4, -9, 7.4, -6, 9, -3.4], 0.4, m.glow, 2.4);
      p.shard(-13.4, -3.4, -64, 6, 1.7, c3); p.shard(-11.4, -1.4, -108, 4.4, 1.4, c1);
      p.ell(2, -0.4, 4.4, 1.6, m.leaf, { clip: wood, line: -1 }); 
    } else {
      p.poly([-13.4, -13, 13.4, -13, 12.2, 0, -12.2, 0], wood, { vy: 0.5 });
      p.rect(-13.4, -4, 26.8, 4, wood, { line: -1, clip: wood, bias: -0.14 });
      for (const y of [-9.2, -4.8]) { p.ink([-13, y, 13, y], 0.24, wood, 0.8); p.ink([-13, y + 0.5, 13, y + 0.5], 0.14, wood, 3.2); }
      for (const [x, y] of [[-3, -11], [3, -7], [-4, -2.6]]) p.inkc([x - 2, y, x, y - 0.4, x + 2.4, y + 0.1], 0.15, wood, 1);
      for (const x of [-10.4, 7.4]) { p.poly([x - 1.9, -13, x + 1.9, -13, x + 1.8, 0, x - 1.8, 0], gold, { lw: 0.3 }); p.stud(x, -10.4, 0.6, gold); p.stud(x, -2.4, 0.6, gold); }
      p.rect(-13.8, -13.8, 27.6, 2.2, gold, { hw: 24, lw: 0.3 }); p.poly([-13, -2, 13, -2, 12.4, 0.8, -12.4, 0.8], gold, { hw: 24, lw: 0.3 });
      // lock plate with a keyhole nose
      p.blob([-4.6, -13.2, 1.4, -13.2, 1.8, -8.4, -1.6, -5.8, -5, -8.4], gold, { lw: 0.35 }, 3); p.ell(-1.6, -10.6, 0.95, 0.95, m.ink, { line: -1, level: 1 }); p.poly([-2.1, -10.4, -1.1, -10.4, -0.7, -7.8, -2.5, -7.8], m.ink, { line: -1, level: 1 });
      // cobweb in the corner
      for (const q of [[-13, -4, -9, -3.6, -6.6, -1], [-13, -6.6, -7, -5.6, -3.6, -1]]) p.inkc(q, 0.13, web, 2); p.ink([-12.8, -1.2, -7.4, -6.2], 0.13, web, 2);
    }
    // lower teeth stand on the rim (tongue slips between them)
    for (let i = 0; i < 6; i++) {
      const x = -6.4 + i * 3.7; if (i === 4 && !(atk && f === 1)) continue;
      if (geode) p.shard(x, -11, (i - 2.5) * 5, 4 + (i % 2) * 1.8, 1.55, [c1, c2, c3][i % 3]);
      else p.poly([x - 1.35, -13.2, x + 1.35, -13.2, x + 0.3, -15.8 - (i % 2) * 0.9], tooth, { lw: 0.25, hw: 2 });
    }

    // ---------------------------------------------------------------- lid / upper shell, in its hinge frame
    p.at(HX, HY, -open, () => {
      for (let i = geode ? 1 : 0; i < 4; i++) {
        const x = 14.6 + i * 3.4;
        if (geode) p.shard(x, -1.6, 180 + (i - 1.5) * -5, 5.6 + ((i + 1) % 2) * 2.4, 1.6, [c3, c1, c2][i % 3]);
        else p.poly([x - 1.4, -0.6, x + 1.4, -0.6, x + 0.2, 3 + ((i + 1) % 2) * 1.1 + (i === 3 ? 1.4 : 0)], tooth, { lw: 0.25, hw: 2 });
      }
      if (geode) {
        p.blob([-1, 0, -1.6, -5, 3, -10.6, 10, -13.4, 18, -12.4, 25, -7.6, 27.6, -1.6, 26.6, 0.6, 13, -1, 4, -0.4], wood, { vy: 1 }, 3);
        p.poly([-1, -4, 3, -10.6, 10, -13.4, 9, -7, 2, -4], wood, { line: -1, clip: wood, bias: 0.16 }); p.poly([10, -13.4, 18, -12.4, 17, -6, 9, -7], wood, { line: -1, clip: wood, bias: 0.06 }); p.poly([18, -12.4, 25, -7.6, 27.6, -1.6, 20, -3, 17, -6], wood, { line: -1, clip: wood, bias: -0.1 });
        p.tube([0, -0.8, 9, -1.6, 18, -1.4, 26.4, -0.6], 1.5, 1.5, gold, { clipAny: true, lw: 0.25 });
        p.ink([14, -12, 13, -8.6, 15, -6, 14, -3.4], 0.4, m.glow, 2.4);
        p.shard(6.4, -11, -22, 8, 2.1, c1); p.shard(10.4, -12.4, 4, 10.4, 2.5, c3); p.shard(14.4, -12, 24, 6.4, 1.8, c2);
        p.ell(21, -10.2, 3.6, 1.6, m.leaf, { lw: 0.25 }, 28); p.ell(3, -8.4, 2.6, 1.3, m.leaf, { lw: 0.25 }, -46);
      } else {
        p.blob([-0.6, 0, -0.8, -5.4, 4, -10, 13, -11.6, 22, -10, 26.8, -5.4, 26.8, 0, 13, 0.3], wood, { vy: 1 }, 4);
        p.poly([-0.6, 0.2, 26.8, 0.2, 26.8, -1, -0.6, -1], woodDk, { line: -1, clip: wood });
        for (const y of [-4, -7.6]) { p.inkc([0, y + 0.4, 13, y - 0.6, 26, y + 0.4], 0.24, wood, 0.8, { clip: wood }); p.inkc([0, y + 0.9, 13, y - 0.1, 26, y + 0.9], 0.14, wood, 3.4, { clip: wood }); }
        for (const x of [3, 20.8]) { p.blob([x - 1.9, 0, x - 1.9, -5, x - 1.2, -10, x + 1.2, -10.8, x + 2, -5, x + 1.9, 0], gold, { lw: 0.3 }, 3); p.stud(x, -6.6, 0.6, gold); p.stud(x, -2.6, 0.6, gold); }
        p.rect(-1.2, -1.7, 28.6, 2, gold, { hw: 24, lw: 0.3 });
        p.inkc([4.8, -9, 10, -10.6, 15, -10.6], 0.35, wood, 3.4, { clip: wood });
        // guttering candle and wax
        p.at(8, -10.8, open * 0.7, () => {
          p.blob([-2.6, 1.4, -1.8, -0.4, 1.8, -0.4, 2.8, 1.2, 0, 2], tooth, {}); p.rect(-1.3, -4.6, 2.6, 5, tooth, { lw: 0.3 }); p.cap(1, -4, 1.3, -1.6, 0.5, 0.65, tooth, { lw: 0.2 });
          if (!P.dead) { const w = sin(ph * 2) * 0.6 - (walk ? 1 : 0); p.blob([-1.2, -5.4, w, -9.6, 1.2, -5.4, 0, -4.4], flame, { line: -1 }); p.ell(0, -5.6, 0.5, 0.9, m.core, { line: -1 }); }
        });
      }
    });
    if (!geode && (walk && hop > 3 || P.anim === 'hit' || (atk && f === 2))) for (const [x, y] of [[-3, -31], [5, -27], [16, -28]]) { p.ell(x + f, y - hop * 0.5, 1.5, 1.7, gold, { lw: 0.25 }); p.ell(x + f - 0.3, y - hop * 0.5 - 0.3, 0.6, 0.8, gold, { line: -1, level: 3.8 }); }
  });
  foot(-10, false); foot(7.6, false);
  if (walk && hop < 0.5) { const dust = r.m('#e8e4ec', { alpha: 0.7, outline: false, rim: false, contrast: 0.5 }); p.puff(-15, -1.8, 1.8, dust); p.puff(15, -1.6, 1.5, dust); }
}
