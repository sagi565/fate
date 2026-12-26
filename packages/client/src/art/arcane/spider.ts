// Spider rig: eight jointed legs on an alternating gait, a rearing wind-up and a real pounce;
// it flips on its back and curls up when it dies.
//   gravesilk_spider  fluffy cemetery spider, abdomen bandaged in grave silk
//   widow_weaver      lacquer-black seamstress: hourglass, needle feet, mourning hat, thread spool
//   lady_ravenmoor    boss, painted in ./ravenmoor.ts
import { eyePair, moodOf, FLAT, type MobKit, type MP } from '../mobs';
import { Pen, lerp, sin, cos, stance } from './pen';
import { ravenmoor } from './ravenmoor';

export interface LegStyle { r: number; tip: number; fur?: number; band?: number; claw?: number }

/** One spider leg: hip → high knee → ankle → toe as a single tapered curve. */
export function spiderLeg(p: Pen, hx: number, hy: number, fx: number, fy: number, knee: number, mat: number, st: LegStyle, bias = 0) {
  const d = Math.sign(fx - hx) || 1, r = p.K.r;
  const kx = lerp(hx, fx, 0.52) + d * 1.2, ky = Math.min(hy, fy) - knee;
  const ax = lerp(kx, fx, 0.72) + d * 1.1, ay = lerp(ky, fy, 0.6);
  const g = r.newGroup();
  p.tube([hx, hy, lerp(hx, kx, 0.55), lerp(hy, ky, 0.72) - 0.8, kx, ky], st.r, st.r * 0.95, mat, { g, bias }, 4);
  p.tube([kx, ky, ax, ay, fx, fy], st.r * 0.92, st.r * 0.34, mat, { g, bias }, 5);
  if (st.fur !== undefined) for (const [u, v] of [[0.35, 0.9], [0.7, 0.7]]) {
    const x = lerp(kx, ax, u), y = lerp(ky, ay, u);
    p.poly([x - st.r * 0.6, y - 1, x + d * (st.r + 1.5 * v), y - 0.6, x + d * st.r * 0.4, y + 1.6], st.fur, { line: -1, bias });
  }
  if (st.band !== undefined) { p.ell(kx, ky, st.r * 1.2, st.r * 1.1, st.band, { lw: 0.25, bias }); p.ell(ax, ay, st.r * 0.82, st.r * 0.7, st.band, { line: -1, bias }); }
  if (st.claw !== undefined) p.cap(lerp(ax, fx, 0.55), lerp(ay, fy, 0.55), fx, fy, st.r * 0.52, 0.16, st.claw, { line: -1, bias });
}

export interface Gait { feet: number[]; hips: number[]; raise: number; curl: number; reach: number }

/** Where leg i (0 = rear) of a row stands this frame; the two rows step in opposite tetrapods. */
export function footOf(P: MP, G: Gait, i: number, back: boolean, stride = 4.4): [number, number] {
  const phase = P.t * 360 + ((i + (back ? 1 : 0)) % 2 ? 180 : 0);
  let x = G.feet[i] + (back ? 2.4 : 0), y = back ? -1.4 : -0.3;
  if (P.anim === 'walk') { x += sin(phase) * stride; y -= Math.max(0, cos(phase)) * stride * 0.9; }
  if (i === 3 && G.raise) { x += G.raise * 1.5 + (back ? 2 : 0); y -= G.raise * (back ? 19 : 22); }
  if (i === 2 && G.raise > 0.5) { x += 1.5; y -= G.raise * 4; }
  if (G.reach) { x += G.reach * (i === 3 ? 7 : i === 2 ? 4 : i === 0 ? -4.5 : -2); y -= G.reach * (i === 3 ? 7 : i === 2 ? 3 : 1); }
  if (G.curl) { x = lerp(x, G.hips[i] + (i < 2 ? -5 : 5) + (i - 1.5) * 1.5, G.curl); y = lerp(y, 1.5 + (i % 2) * 2, G.curl); }
  return [x, y];
}

export function spider(K: MobKit, P: MP) {
  if (K.id === 'lady_ravenmoor') return ravenmoor(K, P);
  const widow = K.id === 'widow_weaver';
  const atk = P.anim === 'attack', walk = P.anim === 'walk', dead = P.dead;
  const flip = dead > 0.35;
  const tumble = dead ? [-5, -30, -27.5, -27, -27][P.frame] - (widow && flip ? 5 : 0) : 0;
  const hop = atk ? [0, -3.2, -6, -2.5, 0][P.frame] : 0;
  stance(K, P, { squash: 0.7, dy: dead ? tumble : 0, dx: atk ? [0, -2, 2.5, 3, 1][P.frame] : 0, flip });
  const p = new Pen(K), { r, m } = K, mood = moodOf(K, P);
  const ph = P.t * 360, br = P.anim === 'idle' ? sin(ph) : 0;
  const by = -12.5 + hop + (walk ? Math.abs(sin(ph)) * -1.2 : br * 0.6);
  const pitch = atk ? [-3, -17, 8, 4, 0][P.frame] : walk ? sin(ph * 2) * 1.6 : P.anim === 'hit' ? -10 : 0;

  const fur = m.prim, furDk = m.dark, silk = m.sec;
  const tip = r.m(widow ? '#e2b64a' : '#e9e2f2', { spec: true });
  const red = r.m('#e8274a', { spec: true, rim: false });
  const lace = r.m('#e8dcf0', { contrast: 0.6, rim: false });
  const gloss = r.m('#cdb8ee', { rim: false, contrast: 0.5 });
  const st: LegStyle = widow ? { r: 1.15, tip: 0.3, band: tip, claw: tip } : { r: 1.75, tip: 0.5, fur, claw: tip };

  const G: Gait = {
    feet: widow ? [-17, -8, 11, 20] : [-15.5, -7, 10.5, 18], hips: [0, 2, 5, 7],
    raise: atk ? [0.2, 1, 0, 0, 0][P.frame] : P.anim === 'hit' ? 0.35 : 0, curl: flip ? 1 : 0,
    reach: atk ? [0, 0, 1, 0.35, 0][P.frame] : 0,
  };
  const knee = widow ? 14 : 9.5;
  const row = (back: boolean) => {
    for (const i of back ? [0, 1, 2, 3] : [0, 3, 1, 2]) {
      const [fx, fy] = footOf(P, G, i, back);
      const raised = i === 3 && G.raise > 0.5;
      const lift = raised ? -2 : knee - (i === 0 || i === 3 ? 1.5 : 0) + (back ? 1.5 : 0) + hop * 0.4;
      spiderLeg(p, G.hips[i] + (back ? 1 : 0), by + 1.5, fx, fy, G.curl ? 5 : lift, back ? furDk : fur, back ? { ...st, r: st.r * 0.92 } : st, back ? -0.14 : 0);
    }
  };
  row(true);

  p.at(3, by, pitch, () => {
    // ---------------------------------------------------------------- abdomen
    const ab = -12.5 - br * 0.3, ay = -4.2 + br * 0.5 + (atk ? [0, 2, -1, 0, 0][P.frame] : 0);
    if (widow) {
      // teardrop abdomen, lacquer shine, lace trim, crimson hourglass
      p.poly([ab - 9.5, ay - 3, ab - 13.6, ay + 1.6, ab - 8.4, ay + 4], fur, {});
      p.ell(ab, ay, 11, 10.4, fur, {});
      p.ell(ab - 1, ay + 5, 9, 5, fur, { line: -1, clip: fur, bias: -0.16 });
      p.blob([ab - 7, ay - 5.6, ab - 3.4, ay - 8.6, ab + 1, ay - 9, ab - 1.4, ay - 7, ab - 5, ay - 4], gloss, { line: -1, level: 3.2, flat: true });
      p.ell(ab + 4, ay - 7.4, 1, 0.7, gloss, { line: -1, level: 3.2 });
      p.blob([ab - 4, ay - 3.6, ab, ay - 4.4, ab + 4, ay - 3.6, ab + 0.9, ay + 0.8, ab + 3.6, ay + 5.4, ab, ay + 6.4, ab - 3.6, ay + 5.4, ab - 0.9, ay + 0.8], red, { lw: 0.3 });
      p.ink([ab - 2.2, ay - 2.6, ab + 1.6, ay - 2.8], 0.35, red, 3.8);
      for (let i = 0; i < 5; i++) { const a = -150 + i * 24; p.ell(ab + sin(a) * 9, ay - cos(a) * 8.6, 0.55, 0.55, tip, { line: -1, level: 3 }); }
      // thread spool strapped on top, one strand running to the needle feet
      p.at(ab + 1.6, ay - 11.4, 14, () => {
        p.ell(0, 2, 4.4, 1.3, m.wood, {});
        p.rect(-3, -3.2, 6, 5, red, {});
        for (let i = 0; i < 4; i++) p.inkc([-3, -2.3 + i * 1.25, 0, -1.8 + i * 1.25, 3, -2.3 + i * 1.25], 0.2, red, i % 2 ? 3.4 : 1);
        p.ell(0, -3.4, 4.4, 1.3, m.wood, {}); p.ell(0, -3.7, 1.2, 0.4, m.wood, { line: -1, level: 0.8 });
        p.cap(2, -1, 7, -9, 0.34, 0.26, tip, { lw: 0.2 }); p.ell(7, -9, 0.7, 0.9, tip, { lw: 0.2 }, 30);
      });
    } else {
      // fur tufts, then the round abdomen wrapped in silk bandages
      for (let i = 0; i < 19; i++) {
        const a = -172 + i * 15.6, x = ab + sin(a) * 9.8, y = ay - cos(a) * 9;
        p.poly([x - cos(a) * 2.3, y - sin(a) * 2.3, x + sin(a - 14) * 2.5, y - cos(a - 14) * 2.5, x + cos(a) * 2.3, y + sin(a) * 2.3], i % 2 ? furDk : fur, { line: i % 2 ? 0 : -1 });
      }
      p.ell(ab, ay, 10.6, 9.8, fur, { line: -1 });
      p.ell(ab + 0.5, ay + 5.6, 8, 4, furDk, { line: -1, clip: fur, bias: -0.05 });
      const wrap = (q: number[], w: number) => { p.tube(q, w, w, silk, { clip: fur, line: -1 }); p.inkc(q.map((v, i) => i % 2 ? v + w * 0.92 : v), 0.24, silk, 0.7, { clipAny: true }); p.inkc(q.map((v, i) => i % 2 ? v - w * 0.45 : v), 0.18, silk, 3.2, { clip: silk }); };
      wrap([ab - 11, ay + 1.4, ab - 3, ay + 4.4, ab + 6, ay + 2, ab + 11, ay - 3], 1.6);
      wrap([ab - 11, ay - 3, ab - 2, ay - 0.4, ab + 6, ay - 3.4, ab + 10, ay - 7], 1.7);
      wrap([ab - 9, ay - 7, ab - 2, ay - 5.6, ab + 5, ay - 9.4], 1.5);
      p.tube([ab - 6.4, ay - 9, ab - 1.6, ay - 1, ab - 2, ay + 9.6], 1.3, 1.3, silk, { clipAny: true, lw: 0.25 });
      // little skull charm tied over the knot
      p.at(ab - 3, ay - 4.6, -8, () => {
        const g = r.newGroup();
        p.ell(0, 0, 3.4, 3, m.tooth, { g }); p.rect(-1.7, 1.6, 3.4, 2.4, m.tooth, { g });
        p.ell(-1.3, 0.3, 0.9, 1.05, m.ink, { line: -1, level: 1 }); p.ell(1.3, 0.3, 0.9, 1.05, m.ink, { line: -1, level: 1 });
        p.ink([-0.6, 2.7, -0.6, 3.8], 0.16, m.ink); p.ink([0.6, 2.7, 0.6, 3.8], 0.16, m.ink);
      });
      // loose bandage end drifting behind
      const q = walk ? sin(ph) * 1.6 : br;
      p.tube([ab - 8.6, ay - 5, ab - 13, ay - 6.6 + q, ab - 15.4, ay - 3.4 + q, ab - 18, ay - 4.6 - q], 0.95, 0.6, silk, {});
    }
  });

  row(false);

  p.at(3, by, pitch, () => {
    // ---------------------------------------------------------------- head
    const hx = 5, hy = -0.6, g = r.newGroup();
    if (!widow) for (let i = 0; i < 14; i++) {
      const a = -136 + i * 17, x = hx + sin(a) * 7.2, y = hy - cos(a) * 6.4;
      p.poly([x - cos(a) * 1.9, y - sin(a) * 1.9, x + sin(a - 14) * 2.1, y - cos(a - 14) * 2.1, x + cos(a) * 1.9, y + sin(a) * 1.9], fur, { g });
    }
    p.ell(hx, hy, 8, 7, fur, { g });
    if (widow) p.blob([hx - 5.6, hy - 2.4, hx - 2.8, hy - 5.4, hx + 0.4, hy - 6, hx - 1.8, hy - 4, hx - 4, hy - 1.4], gloss, { line: -1, level: 3.2, flat: true });
    else p.ell(hx - 1.5, hy - 3.6, 4, 1.7, fur, { line: -1, level: 3 }, -14);
    // muzzle, fangs
    const open = atk ? [0.3, 0.8, 1, 0.6, 0.2][P.frame] : 0.15 + br * 0.08;
    if (open > 0.5) p.ell(hx + 3.4, hy + 5, 3, 1.5 + open, m.mouth, { level: 1.6 });
    for (const d of [-1, 1]) {
      const fx = hx + 3.4 + d * (1.5 + open * 0.8), fy = hy + 4.4;
      p.ell(fx, fy, 1.9, 1.7, fur, { g: r.newGroup(), lw: 0.3, bias: 0.06 });
      p.tube([fx, fy + 0.8, fx + d * 0.7, fy + 2.6, fx - d * 0.3 + open * 0.5, fy + 4.2], 0.85, 0.15, widow ? red : m.tooth, { lw: 0.25 });
    }
    // eight eyes: the big pair carries the mood, six beads sit on the brow
    const beads: [number, number, number][] = [[-3.5, -1.2, 0.95], [-2.2, -3.7, 0.75], [1.2, -4.9, 0.65], [4.4, -5, 0.6], [6.6, -3.9, 0.55]];
    for (const [x, y, q] of beads) { p.ell(hx + x, hy + y, q + 0.25, q + 0.25, m.ink, { line: -1, level: 1 }); p.ell(hx + x, hy + y, q, q, dead ? m.ink : m.glow, { line: -1 }); p.ell(hx + x - q * 0.3, hy + y - q * 0.3, q * 0.35, q * 0.35, m.eye, FLAT(4)); }
    const [ex, ey] = p.pt(hx + 0.9, hy + 0.3), [ex2] = p.pt(hx + 6, hy + 0.3);
    if (mood === 'hurt' || mood === 'dead') { r.ellipse(ex, ey, 2.3, 2.4, m.eye, FLAT(3)); r.ellipse(ex2, ey, 1.9, 2.2, m.eye, FLAT(3)); }
    eyePair(K, P, ex, ey, ex2 - ex, 2.2, 2.4, { style: 'white', lid: widow ? 0.4 : 0.12, glow: true, slit: widow, far: 0.85, skin: fur });
    if (widow) {
      // mourning pillbox hat, bow and birdcage veil
      p.at(hx - 1.4, hy - 6.4, -14, () => {
        p.ell(0, 0.6, 5.6, 1.5, silk, {});
        p.poly([-3.5, 0.4, 3.5, 0.4, 3.9, -4.4, -3.9, -4.4], silk, {}); p.ell(0, -4.4, 3.9, 1.05, silk, { line: 0, lw: 0.2, level: 2.8 });
        p.rect(-3.4, -0.9, 6.8, 1.2, red, { line: -1 });
        p.poly([-3, -0.6, -6.4, -3, -6, 1], red, {}); p.ell(-3, -0.4, 0.9, 0.9, red, { bias: 0.1 });
        p.tube([-2.6, -1.4, -4, -6.4, -7.6, -8.4], 1.1, 0.2, tip, {});
      });
      for (let i = 0; i < 3; i++) p.inkc([hx - 4 + i * 4, hy - 5.8, hx - 3.4 + i * 4, hy - 3.6, hx - 3.8 + i * 4.2, hy - 0.8], 0.11, lace, 2, { clipAny: true });
      p.inkc([hx - 6, hy - 3.8, hx, hy - 3.4, hx + 6.4, hy - 4.6], 0.11, lace, 2, { clipAny: true });
    }
  });
  // pounce streaks
  if (atk && P.frame === 2) {
    const wh = r.m(widow ? '#ff9ab0' : '#f2ffe0', { emissive: true, outline: false, rim: false, alpha: 0.5 });
    p.swoosh(14, -10, 15, -20, 105, 3.6, wh); p.swoosh(12, -8, 12, 10, 112, 2.4, wh);
  }
}
