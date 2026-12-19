// ---------------------------------------------------------------------------
// Hair silhouettes for the bust painter, in head-local units: the cranium is a
// circle of radius 20 at the origin, the face is turned toward +x (3/4 view),
// eyes sit at y≈9, the chin at y≈30. Every style returns a `back` layer
// (painted behind the shoulders) and a `front` layer (painted over the face).
// Sharp spline points (k=0) are lock tips: they get strand lines, tip tint and
// fx sparks.
// ---------------------------------------------------------------------------
import type { HairStyleId } from '@fate/shared';
import type { Rng } from '../core/rng';
import { V, pol, lock } from './paint';

export interface HairShape {
  back: V[][];
  front: V[][];
  /** close-cropped areas painted as stubble over the scalp */
  stubble?: V[][];
  /** decorative hair ties (accent colour) */
  ties?: [number, number, number][];
  braid?: [number, number][];
  curls?: boolean;
  /** hairline used for the forehead cast shadow (no fringe -> softer) */
  fringe: boolean;
  /** silhouette top (for framing) */
  top: number;
}

const hairline = (x: number) => -7.5 + 0.018 * (x - 4) * (x - 4);

/** Fringe from right to left: tips [x, y]; valleys on the hairline between. */
function fringe(tips: [number, number][], dip = 0): V[] {
  const out: V[] = [];
  for (let i = 0; i < tips.length; i++) {
    const [x, y] = tips[i];
    out.push([x, y, 0]);
    if (i < tips.length - 1) {
      const nx = (x + tips[i + 1][0]) / 2 + 1.2;
      out.push([nx, Math.min(hairline(nx) + dip, (y + tips[i + 1][1]) / 2 - 2.5)]);
    }
  }
  return out;
}

/** Dome: smooth arc of points from angle a0 to a1 with radius fn. */
function dome(a0: number, a1: number, n: number, r: (t: number) => number, k = 1): V[] {
  const out: V[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push(pol(a0 + (a1 - a0) * t, r(t), 0, 0, k)); }
  return out;
}

/** Spiky crown: spikes [angle, radius, skew] separated by valleys at radius base. */
function spikes(list: [number, number, number][], base: number | ((a: number) => number), cx = 0, cy = 0): V[] {
  const out: V[] = [];
  const rb = typeof base === 'number' ? () => base : base;
  for (let i = 0; i < list.length; i++) {
    const [a, r, sk] = list[i];
    const prev = i > 0 ? list[i - 1][0] : a - (list[1][0] - a);
    const va = (a + prev) / 2;
    out.push(pol(va, rb(va), cx, cy));
    out.push(pol(a + sk, r, cx, cy, 0));
  }
  const last = list[list.length - 1][0];
  const va = last + (last - list[list.length - 2][0]) / 2;
  out.push(pol(va, rb(va), cx, cy));
  return out;
}

/** Bumpy (curly) arc. */
function bumps(a0: number, a1: number, n: number, r: number, amp: number, cx = 0, cy = 0): V[] {
  const out: V[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = a0 + (a1 - a0) * (i / (n * 2));
    out.push(pol(a, r + (i % 2 ? amp : -amp * 0.3), cx, cy, i % 2 ? 1 : 0.15));
  }
  return out;
}

/**
 * Flame-like spikes: tips (sharp) with valleys placed part-way out between
 * neighbouring tips (so each lock is a wide wedge, not a finger); each flank
 * gets a midpoint pushed sideways by `bend` so locks curl like flames.
 */
function flames(start: [number, number], tips: [number, number][], end: [number, number], bend = 0.07, k = 0.7, cx = -1, cy = -6): V[] {
  const vs: [number, number][] = [start];
  for (let i = 1; i < tips.length; i++) {
    const mx = (tips[i - 1][0] + tips[i][0]) / 2, my = (tips[i - 1][1] + tips[i][1]) / 2;
    const r = Math.hypot(mx - cx, my - cy);
    const rr = Math.max(21.5, r * k);
    vs.push([cx + (mx - cx) / r * rr, cy + (my - cy) / r * rr]);
  }
  vs.push(end);
  const out: V[] = [];
  for (let i = 0; i < tips.length; i++) {
    const [ax, ay] = vs[i], [tx, ty] = tips[i], [bx, by] = vs[i + 1];
    out.push([ax, ay, 0.8]);
    const l1 = Math.hypot(tx - ax, ty - ay) || 1;
    out.push([(ax + tx) / 2 - (ty - ay) * bend, (ay + ty) / 2 + (tx - ax) * bend, 1]);
    out.push([tx, ty, 0]);
    void l1;
    out.push([(tx + bx) / 2 - (by - ty) * bend * 0.6, (ty + by) / 2 + (bx - tx) * bend * 0.6, 1]);
  }
  out.push([end[0], end[1]]);
  return out;
}

const sideburnL: V[] = [[-18.8, 9, 0.4], [-16.5, 1.5]];
const temple = (y = 5): V[] => [[20.2, y, 0], [17.8, 0.5]];

export function hairShape(id: HairStyleId, R: Rng): HairShape {
  switch (id) {
    case 'short': return {
      fringe: true, top: -25,
      back: [],
      front: [[...dome(163, 362, 8, (t) => 21.5 + Math.sin(t * Math.PI) * 2.8), ...temple(5),
        ...fringe([[16.5, 3], [12, 3.5], [7.5, 4], [2.5, 3.2], [-2.5, 2.6], [-7.5, 2], [-12, 1.2]]), ...sideburnL]],
    };
    case 'spiky': return {
      fringe: true, top: -39,
      back: [],
      front: [[...flames([-19, 6], [[-30, 8], [-35, -10], [-30, -27], [-16, -37], [1, -39], [15, -34], [25, -22], [27.5, -8]], [20.5, 1], 0.06, 0.72),
        ...temple(6), ...fringe([[17, 5.5], [10.5, 7.5], [3.5, 5], [-3, 6.5], [-9.5, 3.5]], 1), ...sideburnL]],
    };
    case 'messy': {
      const tips: [number, number][] = [[-29, 7], [-32, -10], [-28, -27], [-15, -33], [0, -34], [13, -31], [24, -22], [27, -8]].map(([x, y]) => [x + (R() - 0.5) * 7, y + (R() - 0.5) * 7]);
      const ft: [number, number][] = [];
      for (let x = 17.5; x > -15; x -= 4.2 + R() * 1.6) ft.push([x + (R() - 0.5) * 2, 1.5 + R() * 5.5]);
      return { fringe: true, top: -36, back: [], front: [[...flames([-19, 6], tips, [20.5, 1], (R() - 0.5) * 0.16, 0.74), ...temple(6), ...fringe(ft, 1), ...sideburnL]] };
    }
    case 'long': return {
      fringe: true, top: -25,
      back: [[pol(200, 23), [-27, 8], [-30, 30], [-29.5, 50], [-26, 58, 0], [-21, 54], [-15, 60, 0], [-9, 52], [0, 50], [12, 52], [20, 58, 0], [24, 52], [28, 58, 0], [29, 40], [27, 14], pol(-20, 23)]],
      front: [
        [...dome(165, 362, 8, (t) => 22 + Math.sin(t * Math.PI) * 2.5), [21.5, 10], [22.5, 22], [21, 30, 0], [19, 20], [18, 4],
          ...fringe([[15, 3.5], [10, 4.5], [5.5, 2], [1, 4], [-4, 1.5], [-9, 2.5], [-13, 1]]), [-15.5, 6], [-17, 20], [-19.5, 34, 0], [-22.5, 20], [-21.5, 8]],
      ],
    };
    case 'ponytail': return {
      fringe: true, top: -24,
      back: [[[-17, -17], [-27, -18], [-36, -8], [-40, 8], [-37, 26], [-40, 40, 0], [-33, 30], [-30, 44, 0], [-29, 24], [-31, 8], [-27, -2], [-19, -6]]],
      ties: [[-21, -12, 3.6]],
      front: [[...dome(165, 362, 8, (t) => 21.2 + Math.sin(t * Math.PI) * 1.6), ...temple(4),
        ...fringe([[15.5, 1.5], [10.5, 2.5], [6, 0.5], [1, 2], [-4.5, -0.5], [-10, 0]], -0.5), ...sideburnL]],
    };
    case 'bob': return {
      fringe: true, top: -26,
      back: [[pol(195, 24), [-26, 12], [-25, 23], [-21, 27, 0], [-19, 24], pol(30, 22), [24.5, 24, 0], [24, 8], pol(-15, 24)]],
      front: [[[-23, 25.5, 0], [-25.4, 14], [-25, 4], ...dome(195, 345, 7, (t) => 24.2 + Math.sin(t * Math.PI) * 1.6), [24.2, 6], [24.4, 16], [23, 25, 0], [21.6, 20.6], [19.6, 23.4, 0], [18, 14], [17.6, 6],
        ...fringe([[15.5, 3.4], [11, 4.2], [6.5, 3.2], [2, 4.4], [-2.5, 3], [-7, 4], [-11.5, 2.6]], 2.5), [-14, 7], [-15, 17], [-16.4, 24, 0], [-18, 20], [-19.6, 26.4, 0]]],
    };
    case 'mohawk': {
      const crest: V[] = [];
      const base: V[] = [];
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const a = 295 - i * 17;
        base.push(pol(a, 17.5));
        if (i < n) crest.push(pol(a - 8.5, 34 - Math.abs(i - 2) * 1.6, 0, 0, 0));
      }
      const fin: V[] = [base[0], crest[0], base[1]];
      for (let i = 1; i < n; i++) { fin.push(crest[i], base[i + 1]); }
      const backLine: V[] = [pol(185, 19.5), pol(230, 21), pol(275, 21), pol(310, 20)];
      return {
        fringe: false, top: -35, back: [],
        stubble: [[...dome(165, 365, 8, () => 20.6), [20, 4], [15, -2], [8, -6], [0, -6.5], [-8, -5], [-14, -2], [-18.5, 7]]],
        front: [[...fin, ...backLine.reverse()]],
      };
    }
    case 'twintails': return {
      fringe: true, top: -25,
      back: [[...lock(-17, -12, -36, 52, 15, -0.2)], [...lock(17, -14, 33, 50, 13, 0.2)]],
      ties: [[-18.5, -12, 3.4], [17.5, -14, 3]],
      front: [[...dome(165, 362, 8, (t) => 21.8 + Math.sin(t * Math.PI) * 2), ...temple(6),
        ...fringe([[16, 3], [11, 4], [6.5, 1.8], [2, 3.5], [-3, 2], [-8, 3], [-12.5, 1.5]]), ...sideburnL]],
    };
    case 'buzz': return {
      fringe: false, top: -21, back: [], front: [],
      stubble: [[...dome(165, 365, 9, () => 20.7), [20, 3], [17, -3], [8, -7], [0, -7.5], [-8, -6], [-14, -3], [-18.2, 6]]],
    };
    case 'curly': return {
      fringe: true, top: -30, curls: true,
      back: [[...bumps(150, 390, 11, 26, 2.2, 0, -1), [20, 14], [-20, 14]]],
      front: [[...bumps(165, 375, 10, 24.5, 2.4, 0, -1), [20.5, 6], [18, 2],
        [15.5, 4.5, 0.6], [13, 0], [10, 5, 0.6], [7, 0], [3.5, 4.5, 0.6], [0, -0.5], [-3.5, 3.5, 0.6], [-7, -1], [-10.5, 3, 0.6], [-13.5, 0], [-17, 6, 0.6], [-19.5, 9]]],
    };
    case 'sideswept': return {
      fringe: true, top: -26,
      back: [],
      front: [[...dome(165, 362, 8, (t) => 22 + Math.sin(t * Math.PI) * 2.6), [21, 8], [20.5, 15, 0], [17.5, 6], [12, 0],
        [13, 7, 0], [6, -2], [2, 4, 0], [-3, -3], [-6, 1.5, 0], [-11, -2], [-13.5, 2.5, 0], ...sideburnL]],
    };
    case 'bun': return {
      fringe: true, top: -34,
      back: [[[-6, -33.5], [1.5, -31], [2.4, -24], [-1, -18.6], [-8, -18], [-13.6, -22.4], [-12.6, -30.4]]],
      ties: [[-4, -19, 3]],
      front: [
        [...dome(165, 362, 8, (t) => 21.2 + Math.sin(t * Math.PI) * 1.4), ...temple(5), ...fringe([[15, 1], [9.5, 2], [4, 0], [-2, 1.5], [-8, -0.5], [-12.5, 0.5]], -0.5), ...sideburnL],
        lock(-15.5, 0, -17.5, 22, 3.2, -0.15), lock(16.5, 1, 19, 20, 2.8, 0.1),
      ],
    };
    case 'flare': return {
      fringe: true, top: -58,
      back: [],
      front: [[...flames([-19, 7], [[-32, -2], [-39, -24], [-30, -45], [-12, -56], [7, -53], [21, -41], [28, -24], [26.5, -7]], [20.5, 2], 0.08, 0.7),
        ...temple(7), ...fringe([[16.5, 3.5], [11, 9.5], [5.5, 2], [0.5, 8], [-5, 1], [-10.5, 4]], 1), [-14.5, 4, 0], [-17.5, 1]]],
    };
    case 'mane': {
      const base: [number, number][] = [[33, 30], [36, 12], [36, -10], [30, -28], [16, -40], [-3, -43], [-21, -38], [-35, -26], [-41, -8], [-42, 12], [-40, 32]];
      const tips = base.map(([x, y]) => [x + (R() - 0.5) * 6, y + (R() - 0.5) * 6] as [number, number]);
      return {
        fringe: true, top: -42,
        back: [[...flames([20, 18], tips, [-22, 34], 0.08, 0.75, 0, 0), [-12, 40], [10, 40]]],
        front: [[...spikes([[165, 28, -5], [190, 30, -4], [215, 31, -2], [240, 32, 0], [265, 31, 2], [290, 30, 4], [315, 29, 5], [340, 27, 6], [362, 24, 7]], 23),
          [20.5, 12, 0], [17.8, 3], ...fringe([[15, 6], [9.5, 4], [4, 6.5], [-1.5, 3], [-7, 5], [-12, 2.5]], 1), [-16, 10, 0], [-18, 2]]],
      };
    }
    case 'slick': return {
      fringe: false, top: -28,
      back: [],
      front: [
        [...spikes([[170, 25.5, -12], [186, 26, -12], [202, 25.5, -8]], 21.5).slice(0, -1), pol(222, 23.5), pol(250, 25.5), pol(278, 27), [11, -25.5], [18, -18], [21.5, -9], [20.2, 1, 0.4], [17, -5], [12, -9.6], [5, -11.6], [-3, -11], [-10, -8], [-15.5, -2], [-18.6, 6, 0]],
        lock(5, -10.5, 11, 3.5, 2.4, 0.2),
      ],
    };
    case 'undercut': return {
      fringe: true, top: -31,
      back: [],
      stubble: [[...dome(150, 300, 6, () => 20.6), [-4, -8], [-12, -5], [-18.5, 7]]],
      front: [[[-17, -6], pol(205, 22), ...dome(220, 340, 6, (t) => 25 + Math.sin(t * Math.PI) * 5), [23, 2], [22, 12, 0], [19.4, 6], [16.5, 2], [15.5, 9.5, 0], [11, 0], [8, 6.5, 0], [4, -3], [0, 1, 0], [-4, -6], [-10, -8]]],
    };
    case 'braid': {
      const b: [number, number][] = [];
      for (let i = 0; i < 8; i++) b.push([-20 - Math.sin(i * 0.5) * 3 + i * 0.4, 14 + i * 5.6]);
      return {
        fringe: true, top: -25, braid: b,
        back: [],
        ties: [[b[7][0], b[7][1] + 3.5, 2.6]],
        front: [[...dome(165, 362, 8, (t) => 21.6 + Math.sin(t * Math.PI) * 1.8), ...temple(5),
          ...fringe([[16, 2], [11, 3], [6, 1.5], [1.5, 2.6], [-3.5, 0.5], [-9, 1.8], [-13, 0]]), [-17, 10], [-20, 14, 0.5], [-21.5, 6]]],
      };
    }
    case 'afro': {
      const ring = bumps(0, 360, 18, 30, 1.6, -2, -9).slice(0, -1);
      return {
        fringe: false, top: -41, curls: true,
        back: [ring],
        front: [[...bumps(162, 378, 12, 30, 1.6, -2, -9), [19.6, 3], [15, -4], [8, -7], [0, -7.5], [-8, -6.5], [-14, -3], [-18.6, 6]]],
      };
    }
    case 'hime': return {
      fringe: true, top: -25,
      back: [[pol(195, 23), [-27, 10], [-28.5, 40], [-28, 57, 0], [-16, 57, 0.2], [0, 57, 0.2], [16, 57, 0.2], [27, 57, 0], [27, 30], [25, 8], pol(-15, 23)]],
      front: [[...dome(170, 365, 8, (t) => 22.4 + Math.sin(t * Math.PI) * 2), [22, 6], [22, 31, 0], [17.5, 31, 0], [17.5, 4, 0],
        [16, 4, 0], [12, 3], [8, 4, 0], [4, 3.4], [0, 4.2, 0], [-4, 3.4], [-8, 4, 0], [-12.5, 3.4, 0], [-14, 4, 0], [-14, 31, 0], [-21.5, 31, 0], [-22, 8]]],
    };
    case 'topknot': return {
      fringe: false, top: -38,
      back: [lock(-3, -22, -11, -40, 7, -0.25)],
      ties: [[-2.5, -22, 3.2]],
      stubble: [[...dome(165, 365, 9, () => 20.6), [20, 3], [17, -3], [8, -7], [0, -7.5], [-8, -6], [-14, -3], [-18.2, 6]]],
      front: [[pol(195, 21), pol(225, 21.5), [-6, -23.5], [2, -23], pol(300, 21.5), pol(330, 21), [19, 0], [14, -6], [6, -9], [-2, -9.5], [-9, -8], [-15, -3]]],
    };
    case 'shaggy': return {
      fringe: true, top: -28,
      back: [[pol(170, 24), [-26, 14], [-23, 27, 0], [-19, 21], [-15, 28, 0], pol(40, 20), [24, 22, 0], [23, 10], pol(-20, 24)]],
      front: [[[-24, 21, 0], [-25.5, 10], ...dome(195, 350, 7, (t) => 25 + Math.sin(t * Math.PI) * 2), [23.5, 9], [22, 20, 0], [19.5, 12], [19, 16, 0], [17, 6],
        ...fringe([[15.5, 6], [11, 4.5], [7, 7], [2.5, 4.5], [-2, 6.2], [-6.5, 3.5], [-10.5, 5.5]], 2), [-13.5, 8], [-15, 18, 0], [-17.5, 12], [-19.5, 22, 0], [-21, 14]]],
    };
    case 'pigtails': return {
      fringe: true, top: -25,
      back: [lock(17, 14, 27, 40, 12, 0.15)],
      ties: [[-19.5, 15, 3], [17.5, 14, 2.8]],
      front: [
        [...dome(165, 362, 8, (t) => 22 + Math.sin(t * Math.PI) * 2), ...temple(6), ...fringe([[16, 2.5], [11, 3.5], [6, 1.5], [1.5, 3.2], [-3.5, 1], [-8.5, 2.5], [-13, 1]]), [-16, 8], [-18.5, 12, 0], [-21, 6]],
        [...lock(-19, 15, -30, 42, 13, -0.16)],
      ],
    };
    case 'waves': {
      const wave = (x0: number, side: number): V[] => [[x0, 10], [x0 + side * 4, 22], [x0 + side * 1, 34], [x0 + side * 5, 46], [x0 + side * 2, 58, 0]];
      return {
        fringe: true, top: -26,
        back: [[pol(195, 23.5), ...wave(-27, -1), [-20, 54], [-12, 62, 0], [0, 56], [12, 60, 0], [20, 54], ...wave(26, 1).reverse(), pol(-15, 23.5)]],
        front: [[...dome(165, 362, 8, (t) => 22.5 + Math.sin(t * Math.PI) * 2.5), [21.5, 8], [23, 18], [20.5, 28, 0], [18.5, 16], [17.5, 4],
          [12, 1], [14.5, 6.5, 0], [8, -1], [5, 4, 0], [0, -2.5], [-5, 2.5, 0], [-9, -1], [-12.5, 3, 0], [-15, 8], [-17, 20], [-15.5, 32], [-19, 44, 0], [-22.5, 32], [-21.5, 18], [-21.5, 7]]],
      };
    }
    case 'bald': return { fringe: false, top: -20, back: [], front: [] };
  }
}

/** Styles that get extra face-framing side locks (MapleStory-style layered hair). */
const SIDELOCKS = new Set<HairStyleId>(['short', 'spiky', 'messy', 'ponytail', 'twintails', 'sideswept', 'bun', 'flare', 'braid', 'pigtails', 'curly', 'undercut']);
const AHOGE = new Set<HairStyleId>(['short', 'messy', 'ponytail', 'twintails', 'sideswept', 'bun', 'braid', 'pigtails', 'shaggy', 'long', 'waves', 'bob', 'hime']);

/**
 * Layer extra locks over a style, seeded per look: pointed side locks framing
 * the face (near + far side), sometimes a long flowing strand, and an ahoge
 * (a single springy lock on the crown). Every name gets its own combination.
 */
export function layerLocks(H: HairShape, id: HairStyleId, R: Rng, fem: boolean): HairShape {
  const front = H.front.slice();
  const back = H.back.slice();
  if (SIDELOCKS.has(id)) {
    const len = fem ? 25 + R() * 6 : 15 + R() * 5;
    const near = id === 'braid' ? null : lock(-17.2, 0, -19.4 - R() * 1.4, len, fem ? 6.4 : 7.4, -0.05 - R() * 0.04, 0);
    if (near) front.push(near);
    // a second, thinner layer in front of the first for depth
    if (fem && R() < 0.6 && near) front.push(lock(-14.4, 2, -15.8, len - 7 - R() * 3, 3.6, -0.08, 0));
    front.push(lock(18.2, 1.5, 20.4 + R() * 1.2, len - 2, fem ? 4 : 5, 0.08 + R() * 0.05, 0));
    if (fem && R() < 0.5) back.push(lock(-22, 6, -26, len + 16, 6, -0.12, 0), lock(22, 6, 25.5, len + 14, 5.4, 0.12, 0));
  }
  if (AHOGE.has(id) && R() < 0.45) {
    const s = R() < 0.5 ? 1 : -1;
    front.push([[-4, -19.5], [-3 + s * 2, -26], [1 + s * 5, -29.5, 0], [-0.5 + s * 1.6, -25.6], [1.5, -19.5]]);
  }
  return { ...H, front, back };
}
