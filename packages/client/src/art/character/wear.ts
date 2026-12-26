// ---------------------------------------------------------------------------
// Sprite side of the design-v3 wearables (art/wear): a Pen over the raster, and
// the entry points draw.ts / headwear.ts / face.ts call.
// ---------------------------------------------------------------------------
import { mix, hexToRgb, ramp, type RGB } from '../core/color';
import type { Mat, Raster } from '../core/raster';
import { along, flow, panel, crease, type V2 } from './ctx';
import type { GCtx } from './gear/body';
import { hemPts, band, gem } from './gear/body';
import { restWeapon } from './pose';
import { HATS, EARS, drawEyewear } from '../wear/hats';
import { PROP_ART, BACK_ART, propRest, PROP_SCALE } from '../wear/props';
import { CUT_SPEC, drawCutChest, drawPattern } from '../wear/garments';
import type { Ink, Pen } from '../wear/pen';

/** Extra materials are appended once to the material table of a look. */
const extra = new WeakMap<(Mat | null)[], Map<string, number>>();
export function matOf(c: GCtx, col: string, o: Ink = {}): number {
  const id = c.kit.id;
  if (id[col] !== undefined) return id[col];
  const mats = c.r.mats;
  let m = extra.get(mats);
  if (!m) extra.set(mats, (m = new Map()));
  const key = col + (o.metal ? 'm' : o.glow ? 'g' : '');
  const hit = m.get(key);
  if (hit !== undefined) return hit;
  const base = hexToRgb(col);
  mats.push({ ramp: ramp(base, o.metal ? 1.25 : 1), ...(o.metal ? { kind: 'metal' as const, spec: true } : o.glow ? { emissive: true, rim: false } : { flatten: 0.12 }) });
  m.set(key, mats.length - 1);
  return mats.length - 1;
}

interface Place { x: number; y: number; ang?: number; kx?: number; ky?: number; g?: number; bias?: number }
export function spritePen(c: GCtx, at: Place): Pen {
  const r: Raster = c.r, a = ((at.ang ?? 0) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), kx = at.kx ?? 1, ky = at.ky ?? kx, k = (kx + ky) / 2;
  const X = (x: number, y: number) => at.x + x * kx * ca - y * ky * sa, Y = (x: number, y: number) => at.y + x * kx * sa + y * ky * ca;
  let g = at.g ?? r.newGroup();
  const byCol = new Map<string, number>();
  const opt = (col: string, o: Ink = {}) => {
    if (!o.flat && !o.on) g = r.newGroup();
    const m = matOf(c, col, o);
    if (!o.on) byCol.set(col, m);
    const clip = o.on ? byCol.get(o.on) ?? matOf(c, o.on) : undefined;
    return { m, o: { g, bias: (at.bias ?? 0) + (o.bias ?? 0), ...(o.flat || o.on ? { line: -1 } : {}), ...(clip !== undefined ? { clip } : {}) } };
  };
  return {
    sw: c.pose.sway, lf: c.pose.lift, back: c.back, tier: c.gk.gear.tier, seed: c.o.seed,
    poly(pts, col, o) { const q = opt(col, o), out = new Array<number>(pts.length); for (let i = 0; i < pts.length; i += 2) { out[i] = X(pts[i], pts[i + 1]); out[i + 1] = Y(pts[i], pts[i + 1]); } r.poly(out, q.m, q.o); },
    ell(x, y, rx, ry, col, o) { const q = opt(col, o); r.ellipse(X(x, y), Y(x, y), rx * kx, ry * ky, q.m, { ...q.o, rot: (o?.rot ?? 0) + a }); },
    cap(x0, y0, x1, y1, w0, w1, col, o) { const q = opt(col, o); r.capsule(X(x0, y0), Y(x0, y0), X(x1, y1), Y(x1, y1), w0 * k, w1 * k, q.m, q.o); },
    ring(x, y, rx, ry, h, col, o) { const q = opt(col, o); r.ellipse(X(x, y), Y(x, y), rx * kx, ry * ky, q.m, { ...q.o, keep: (lx, ly) => c.back || (((lx - at.x) / kx - h[0]) / h[2]) ** 2 + (((ly - at.y) / ky - h[1]) / h[3]) ** 2 > 1 }); },
    glass(x, y, rx, ry, col, al) { r.dab(X(x, y), Y(x, y), rx * kx, ry * ky, hexToRgb(col), al, { rot: at.ang ?? 0 }); },
  };
}

export const isWearHat = (v: string | undefined): boolean => !!v && (v in HATS || v in EARS);
export const wearCaps = (v: string | undefined): boolean => !!v && !!HATS[v]?.caps;
/** Hats, helmets and ears of the shared set. Runs inside withHead. */
export function drawWearHat(c: GCtx, v: string) {
  const p = spritePen(c, { x: c.S.hx, y: c.S.hy });
  const e = EARS[v];
  if (e) { e(p, c.st.bodyTint ? 'skin' : v === 'pig' ? '#f2a0b2' : 'hair'); return; }
  const h = HATS[v];
  h.draw(p, c.st.hatTint ?? h.c[0], h.c[1]);
}

export function drawWearEyes(c: GCtx, eyes: { n: [number, number]; f: [number, number] }) {
  if (!c.st.eyewear || c.back) return;
  const { hx, hy } = c.S;
  drawEyewear(spritePen(c, { x: hx, y: hy }), c.st.eyewear, { ...eyes, r: 2.3, ear: [-5.4, 1.6] }, undefined);
}

const rest = (c: GCtx) => {
  const pr = c.st.prop!, w = restWeapon(c.app.weapon), d = Math.min(1, Math.abs(c.pose.wpn - w) / 45), t = d * d * (3 - 2 * d);
  return propRest(pr, c.app.weapon) * (1 - t) + c.pose.wpn * t;
};
/** The named thing in the front hand; returns false when the look carries a plain weapon. */
export function drawWearProp(c: GCtx): boolean {
  const pr = c.st.prop;
  if (!pr || !PROP_ART[pr]) return false;
  if (c.app.weapon === 'ball' || c.back) return true;
  const art = PROP_ART[pr], k = (PROP_SCALE[pr] ?? 1) * (0.92 + 0.3 * (c.gk.gear.weaponScale - 1));
  const p = spritePen(c, { x: c.S.hF[0], y: c.S.hF[1], ang: rest(c), kx: k });
  art.draw(p, c.st.propTint ?? art.a, art.b ?? '#f4f1ea');
  const g = c.gk.gear;
  if (g.weaponOrnate >= 2) { const q: V2 = along(c.S.hF, rest(c), 1.2 * k, 0); gem(c, q[0], q[1], 0.55); }
  return true;
}
export function drawWearBall(c: GCtx, x: number, y: number, spin: number): boolean {
  if (c.st.prop !== 'basketball') return false;
  PROP_ART.basketball.draw(spritePen(c, { x, y, ang: spin, kx: 0.85 }), c.st.propTint ?? PROP_ART.basketball.a, '#2a2230');
  return true;
}

export function drawWearBack(c: GCtx) {
  const b = c.st.back;
  if (!b || !BACK_ART[b]) return;
  const k = c.kit.body.torso / 8.8;
  BACK_ART[b](spritePen(c, { x: c.back ? 5.6 : -0.6, y: c.S.neckY + 0.8, kx: k }));
}

/** Torso, skirts and coat tails of a garment cut. */
export function drawCutTorso(c: GCtx, torsoPts: (pad?: number, bottom?: number) => number[]) {
  const cut = c.st.cut!;
  const { r, S, kit, pose, gk } = c, B = kit.body, id = kit.id, spec = CUT_SPEC[cut], g = c.G.torso;
  const n = S.neckY, hp = S.hipY, ws = B.waist, hi = B.hip, puff = spec.puff ?? 0, sw = pose.sway, lf = pose.lift, tier = gk.gear.tier;
  const fem = c.st.gender === 'female';
  if (puff > 1.5) r.ellipse(0.2, (n + hp) / 2 + 1.2, B.sh + puff * 0.62, (hp - n) / 2 + 2.1, id.prim, { g });
  r.poly(torsoPts(Math.min(puff, 0.9), hp + 1.7), id.prim, { g });
  if (spec.legs === 'pants' && cut !== 'coat' && cut !== 'raincoat') r.poly([-hi - 0.2, hp - 0.6, hi + 0.2, hp - 0.6, hi + 0.8, hp + 2.4, -hi - 0.8, hp + 2.4], id.pants, { g, line: 0 });
  if (cut !== 'costume' && cut !== 'puffer') { crease(r, -3, n + 3.8, -2.2, hp - 2, id.prim); if (fem) crease(r, 3.2, n + 4.6, 2.4, hp - 3, id.prim, 0.6); }

  const at = { x: 1.7, y: n + 0.4, kx: (B.sh + (cut === 'costume' ? 1 : 0)) / 4.9, ky: B.torso / 8.8 };
  if (c.st.pattern) drawPattern(spritePen(c, { ...at, g }), c.st.pattern, 'prim', patternCol(c), 'acc');

  if (spec.skirt) {
    const k = spec.skirt, m = id[k.c] ?? id.prim, len = Math.min(k.len * (B.leg / 9.8), -hp - 1.2) + 2.2, gs = c.G.skirt;
    const L = flow(-ws - 0.2, hp - 2.2, len, k.flare / len * 1.15, sw, lf, { give: 0.7, wave: 0.03 }), R = flow(ws + 0.2, hp - 2.2, len, -k.flare / len * 1.1, sw, lf, { give: 0.4, wave: 0.03 });
    const a = L[L.length - 1], b = R[R.length - 1];
    const hem = hemPts(a[0], a[1], b[0], b[1], cut === 'gown' || cut === 'sundress' ? 'scallop' : 'straight', 0.6, 5);
    panel(r, L, R, m, { g: gs, folds: k.folds, amp: 0.8, phase: sw * 0.4, hem });
    if (c.st.pattern && m === id.prim) drawPattern(spritePen(c, { x: 0, y: hp, kx: 1, g: gs }), c.st.pattern, k.c, patternCol(c), 'acc', { x0: -10, y0: -2, x1: 10, y1: 9 });
    band(r, [a[0], a[1], b[0], b[1]], cut === 'gown' ? 1.1 : 0.65, tier >= 2 ? gk.m.trim : id.trim, m);
    if (cut === 'kimono') { r.capsule(1.6, hp - 1, 2.6, b[1], 0.3, 0.3, id.trim, { clip: m, line: -1 }); }
  }
  if (spec.coat) {
    const len = Math.min(spec.coat, -hp - 1.5), gs = c.G.skirt;
    const L = flow(-ws - 0.7, hp - 2.4, len + 2.4, 0.2, sw, lf, { give: 0.6, wave: 0.04 }), R = flow(0.2, hp - 2.4, len + 2.2, 0.05, sw, lf, { give: 0.2, wave: 0.02 });
    panel(r, L, R, id.prim, { g: gs, folds: 1.2, amp: 0.6, phase: sw * 0.4 });
    r.poly([cut === 'raincoat' ? 0.1 : 2.5, hp - 2.4, ws + 0.7, hp - 2.4, hi + 1.5, hp + len - 0.7, cut === 'raincoat' ? 0.3 : 2.9, hp + len - 0.2], id.prim, { g: r.newGroup() });
    if (tier >= 2) { const a = L[L.length - 1], b = R[R.length - 1]; band(r, [a[0], a[1], b[0], b[1]], 0.6, gk.m.trim, id.prim); }
  }
  drawCutChest(spritePen(c, at), cut, c.st);
  if (spec.belt) {
    r.rect(-ws - 0.6, hp - 2.6, ws * 2 + 1.2, 1.5, matOf(c, spec.belt), { g, line: 0 });
    r.rect(1.2, hp - 2.9, 1.9, 2.0, tier >= 2 ? gk.m.trim : id.gold, { g: r.newGroup(), line: 0 });
  }
  if (!c.back && tier >= 3) gem(c, 1.9, n + 1.5, 0.55 + tier * 0.06);
}

/** Pattern colour: the trim, unless it would vanish on the cloth. */
export function patternCol(c: GCtx): string {
  const p = c.r.mats[c.kit.id.prim]!.ramp[2] as RGB, t = c.r.mats[c.kit.id.trim]!.ramp[2] as RGB;
  const d = Math.abs(p[0] - t[0]) + Math.abs(p[1] - t[1]) + Math.abs(p[2] - t[2]);
  if (d > 110) return 'trim';
  const l = (p[0] + p[1] + p[2]) / 3, m = mix(p, l > 120 ? [30, 22, 40] : [255, 250, 236], 0.6);
  return '#' + m.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
