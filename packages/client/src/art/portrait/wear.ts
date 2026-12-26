// Portrait side of the design-v3 wearables (art/wear): the same art through a Canvas2D pen.
import { CUT_BIG_PROPS, PROP_ART, BACK_ART } from '../wear/props';
import { HATS, EARS, drawEyewear } from '../wear/hats';
import { drawCutChest, drawPattern } from '../wear/garments';
import type { Ink, Pen } from '../wear/pen';
import { hexToRgb, type RGB } from '../core/color';
import type { Model } from './model';
import { Painter, css, ellipse, linGrad, mix, tone, type Tone } from './paint';

const FIX: Record<string, RGB> = { wood: [150, 100, 60], leather: [112, 72, 48], steel: [184, 194, 212] };
function toneOf(M: Model, c: string): Tone {
  switch (c) {
    case 'prim': return M.prim; case 'sec': return M.sec; case 'acc': return M.acc; case 'trim': return M.trim;
    case 'skin': return M.skin; case 'gold': return M.gold; case 'metal': return M.metal; case 'hair': return M.hairT;
    case 'primDark': return tone(mix(M.prim.lo, M.prim.deep, 0.35)); case 'light': return tone(mix(M.sec.base, [244, 238, 226], 0.78));
  }
  return tone(FIX[c] ?? hexToRgb(c));
}
interface Place { fx: (x: number, y: number) => number; fy: (x: number, y: number) => number; k: number; rot?: number; seed?: Record<string, Path2D>; hole?: (h: [number, number, number, number], x: number, rx: number) => [number, number, number, number] }
export function portraitPen(P: Painter, M: Model, at: Place): Pen {
  const x = P.x, on = new Map<string, Path2D>(Object.entries(at.seed ?? {}));
  const put = (path: Path2D, c: string, o: Ink = {}, box: [number, number, number, number], evenodd = false) => {
    const T = toneOf(M, c);
    if (!o.on) { const u = o.flat ? on.get(c) ?? new Path2D() : new Path2D(); u.addPath(path); on.set(c, u); }
    x.save();
    if (o.on) { const q = on.get(o.on); if (q) x.clip(q); }
    if (o.flat || o.on) { x.fillStyle = css(o.glow ? mix(T.base, [255, 255, 255], 0.25) : T.base); x.fill(path, evenodd ? 'evenodd' : 'nonzero'); }
    else P.part([path], css(T.base), T.ink, (s) => {
      s.fillStyle = linGrad(s, box[0], box[1], box[2], box[3], o.metal ? [[0, T.hi, 0.9], [0.4, T.base, 0], [0.55, T.hi, 0.5], [1, T.deep, 0.7]] : [[0, T.hi, 0.6], [0.45, T.base, 0], [1, T.deep, 0.6]]);
      s.fillRect(-120, -120, 340, 340);
    }, { lw: 0.8, evenodd });
    x.restore();
  };
  const bb = (pts: number[]): [number, number, number, number] => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < pts.length; i += 2) { a = Math.min(a, pts[i]); c = Math.max(c, pts[i]); b = Math.min(b, pts[i + 1]); d = Math.max(d, pts[i + 1]); } return [a, b, c, d]; };
  const map = (pts: number[]) => { const o: number[] = []; for (let i = 0; i < pts.length; i += 2) o.push(at.fx(pts[i], pts[i + 1]), at.fy(pts[i], pts[i + 1])); return o; };
  const path = (o: number[]) => { const p = new Path2D(); for (let i = 0; i < o.length; i += 2) i ? p.lineTo(o[i], o[i + 1]) : p.moveTo(o[0], o[1]); p.closePath(); return p; };
  return {
    sw: 0, lf: 0, back: false, tier: M.rankTier, seed: M.seed,
    poly(pts, c, o) { const q = map(pts); put(path(q), c, o, bb(q)); },
    ell(cx, cy, rx, ry, c, o) { const X = at.fx(cx, cy), Y = at.fy(cx, cy), a = rx * at.k, b = ry * at.k; put(ellipse(X, Y, a, b, (o?.rot ?? 0) + (at.rot ?? 0)), c, o, [X - a, Y - b, X + a, Y + b]); },
    cap(x0, y0, x1, y1, w0, w1, c, o) {
      const X0 = at.fx(x0, y0), Y0 = at.fy(x0, y0), X1 = at.fx(x1, y1), Y1 = at.fy(x1, y1), a = w0 * at.k, b = w1 * at.k, t = Math.atan2(Y1 - Y0, X1 - X0);
      const p = new Path2D(); p.arc(X0, Y0, a, t + Math.PI / 2, t + Math.PI * 1.5); p.arc(X1, Y1, b, t - Math.PI / 2, t + Math.PI / 2); p.closePath();
      put(p, c, o, [Math.min(X0, X1) - a, Math.min(Y0, Y1) - a, Math.max(X0, X1) + b, Math.max(Y0, Y1) + b]);
    },
    ring(cx, cy, rx, ry, h, c, o) {
      const X = at.fx(cx, cy), Y = at.fy(cx, cy), a = rx * at.k, b = ry * at.k, q = at.hole ? at.hole(h, X, a) : [at.fx(h[0], h[1]), at.fy(h[0], h[1]), h[2] * at.k, h[3] * at.k];
      const p = ellipse(X, Y, a, b); p.addPath(ellipse(q[0], q[1], q[2], q[3]));
      put(p, c, o, [X - a, Y - b, X + a, Y + b], true);
    },
    glass(cx, cy, rx, ry, c, a) { x.save(); x.fillStyle = css(hexToRgb(c), a); x.fill(ellipse(at.fx(cx, cy), at.fy(cx, cy), rx * at.k, ry * at.k, at.rot ?? 0)); x.restore(); },
  };
}

// skull units -> bust units; the bust face is wider than the sprite's, so face openings follow the face instead
const HK = 2.5, HY = 2.62;
const headPen = (P: Painter, M: Model) => portraitPen(P, M, {
  fx: (x) => x * HK + 0.4, fy: (_x, y) => y * HY + 0.6, k: HK,
  hole: (h, X, R) => { const l = Math.max(3.43 * (h[0] - h[2]) - 9.4, X - R + 4), r = Math.min(3.43 * (h[0] + h[2]) - 9.4, X + R - 2.2); return [(l + r) / 2, 3.4 * h[1] + 3, (r - l) / 2, 3.4 * h[3] * 0.95]; },
});
export const wearHat = (v: string) => HATS[v];
export const wearEars = (v: string) => EARS[v];
export function paintWearHat(P: Painter, M: Model, v: string) { const h = HATS[v]; h.draw(headPen(P, M), M.st.hatTint ?? h.c[0], h.c[1]); }
export function paintWearEars(P: Painter, M: Model, v: string) { EARS[v](headPen(P, M), M.creature ? 'skin' : v === 'pig' ? '#f2a0b2' : 'hair'); }
export function paintEyewear(P: Painter, M: Model) {
  if (!M.st.eyewear) return;
  drawEyewear(portraitPen(P, M, { fx: (x) => x, fy: (_x, y) => y, k: 1 }), M.st.eyewear, { n: [-6.8, 11.2], f: [12.9, 11.2], r: 7.7, ear: [-20.4, 8.6] }, undefined);
}

const CX = 52, NY = 77.5, BK = 5.2;
const bodyPen = (P: Painter, M: Model, seed?: Record<string, Path2D>) => portraitPen(P, M, {
  // the bust is more frontal than the sprite: the far side of the chest is stretched out
  fx: (x) => CX + 1 + (x <= 2.2 ? x * BK : 2.2 * BK + (x - 2.2) * 13) * (M.shoulder / 34), fy: (_x, y) => NY + y * BK, k: BK, seed,
});
export function paintCut(P: Painter, M: Model, torso: Path2D) {
  const p = bodyPen(P, M, { prim: torso });
  if (M.st.pattern) {
    const d = Math.abs(M.prim.base[0] - M.trim.base[0]) + Math.abs(M.prim.base[1] - M.trim.base[1]) + Math.abs(M.prim.base[2] - M.trim.base[2]);
    drawPattern(p, M.st.pattern, 'prim', d > 110 ? 'trim' : 'primDark', 'acc', { x0: -8, y0: -1, x1: 5, y1: 7 });
  }
  if (M.st.cut) drawCutChest(p, M.st.cut, M.st);
}
export function paintWearBack(P: Painter, M: Model) { const b = M.st.back; if (b && BACK_ART[b]) BACK_ART[b](bodyPen(P, M)); }
export function paintWearProp(P: Painter, M: Model): boolean {
  const pr = M.st.prop, art = pr && PROP_ART[pr];
  if (!art) return false;
  const big = CUT_BIG_PROPS.has(pr!), hx = big ? 86 : 83, hy = big ? 108 : 96, k = big ? 3.3 : 2.9, a = (big ? 8 : 4) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  art.draw(portraitPen(P, M, { fx: (x, y) => hx + (x * ca - y * sa) * k, fy: (x, y) => hy + (x * sa + y * ca) * k, k, rot: a }), M.st.propTint ?? art.a, art.b ?? '#f4f1ea');
  return true;
}
