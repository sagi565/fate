// ---------------------------------------------------------------------------
// Design v3 weapons: every weapon type grows in size (gear.weaponScale) and
// ornament (gear.weaponOrnate 0..3) with rank — E holds a plain starter
// weapon, S a huge, gem-set, glowing legendary one. Weapon space: along(h, a,
// u, v) — u along the weapon (+ toward the tip), v across.
// ---------------------------------------------------------------------------
import type { V2 } from '../ctx';
import { along, rpoly, rad, starPts, lockPts, flow, streamer } from '../ctx';
import type { GCtx } from './body';
import { gem } from './body';
import { drawWearProp } from '../wear';

/** Polygon in weapon space with points given as [u, v] pairs, scaled. */
function wp(c: GCtx, u0: number, pts: number[], s = 1): number[] {
  const { S, pose } = c;
  const h: V2 = [S.hF[0], S.hF[1]];
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(...along(h, pose.wpn, u0 + pts[i] * s, pts[i + 1] * s));
  return out;
}

/**
 * Ground steel: two bevels meeting at the ridge (v = 0), brighter and cleaner with rank, crossed by a
 * glint whose place depends on the weapon's angle, so it runs along the blade as it swings.
 */
function steel(c: GCtx, L: number, W: number): (x: number, y: number) => number {
  const { S, pose, gk } = c, t = gk.gear.tier;
  const a = rad(pose.wpn), ux = Math.sin(a), uy = -Math.cos(a), hx = S.hF[0], hy = S.hF[1];
  // the bevel turned to the key light (up-left) is the bright one
  const lit = Math.cos(a) * -0.55 + Math.sin(a) * -0.62 > 0 ? 1 : -1;
  const pos = L * glintAt(c), wide = 0.7 + t * 0.16, hi = 0.7 + t * 0.022, lo = 0.4 + t * 0.012;
  return (x, y) => {
    const dx = x - hx, dy = y - hy, u = dx * ux + dy * uy, v = -dx * uy + dy * ux;
    const edge = Math.min(1, Math.abs(v) / W);
    const s = v * lit > 0 ? hi + edge * 0.05 : lo + edge * 0.14;
    const g = Math.max(0, 1 - Math.abs(u - pos - v * 0.8) / wide);
    return s + g * (0.1 + t * 0.06);
  };
}
/** 0..1 along the weapon; smooth in every pose channel. */
const glintAt = (c: GCtx) => 0.55 + 0.4 * Math.sin(rad(c.pose.wpn) * 1.6 + c.pose.sway * 0.35 + c.pose.lean * 2);

/** Scythe blade: dark flat, bright ground edge, a glint sliding along the curve. */
function crescent(c: GCtx, t: V2, ang: number, bs: number): (x: number, y: number) => number {
  const a = rad(ang), ux = Math.sin(a), uy = -Math.cos(a), k = c.gk.gear.tier, pos = 0.25 + glintAt(c) * 0.6;
  return (x, y) => {
    const dx = x - t[0], dy = y - t[1], u = dx * ux + dy * uy, q = Math.max(0, (dx * uy - dy * ux) / (14 * bs));
    const mid = -0.55 - q * 1.6 - q * q * 4.2;
    return (u < mid - 0.5 ? 0.74 + k * 0.02 : 0.42 + q * 0.12) + Math.max(0, 1 - Math.abs(q - pos + (u - mid) * 0.03) / 0.09) * (0.1 + k * 0.05);
  };
}

/** Four-point sparkle + soft halo, the reward of high-rank metal. */
function glint(c: GCtx, x: number, y: number, s: number) {
  const { r } = c, W: [number, number, number] = [255, 255, 255];
  r.dab(x, y, s * 1.5, s * 1.5, W, 0.45, { soft: 1 });
  r.stroke(x, y, x + s * 2, y - s * 0.3, s * 0.28, 0.04, W, 0.95); r.stroke(x, y, x - s * 2, y + s * 0.3, s * 0.28, 0.04, W, 0.95);
  r.stroke(x, y, x + s * 0.3, y + s * 2, s * 0.28, 0.04, W, 0.95); r.stroke(x, y, x - s * 0.3, y - s * 2, s * 0.28, 0.04, W, 0.95);
}

export function drawGearWeapon(c: GCtx) {
  if (drawWearProp(c)) return;
  const { r, S, kit, app, pose, gk } = c;
  const id = kit.id, M = gk.m, gear = gk.gear;
  const g = c.G.wpn;
  const h: V2 = [S.hF[0], S.hF[1]];
  const a = pose.wpn;
  const s = gear.weaponScale, o = gear.weaponOrnate;
  const P = (u: number, v = 0) => along(h, a, u, v);
  const glow = gear.glow;
  switch (app.weapon) {
    case 'sword': {
      const L = 12.5 * Math.min(s, 1.4), W = 1.15 + o * 0.28;
      // legendary aura behind the blade
      if (o >= 3) r.poly(rpoly(h, a, [1, -W - 1.0, L * 0.8, -W - 1.1, L + 2.2, 0, L * 0.8, W + 1.1, 1, W + 1.0]), M.energy, { g: r.newGroup(), line: -1 });
      // grip + pommel
      r.capsule(...P(-3.2 * Math.min(s, 1.2)), ...P(1), 0.85, 0.85, o === 0 ? id.leather : M.grip, { g });
      if (o >= 1) for (let i = 0; i < 3; i++) r.capsule(...P(-2.6 + i * 1.1, -0.9), ...P(-2.2 + i * 1.1, 0.9), 0.14, 0.14, M.trim, { clip: M.grip, line: -1 });
      if (o >= 2) gem(c, ...P(-4.1), 0.75, r.newGroup());
      else r.ellipse(...P(-3.9), 1.0, 1.0, o === 0 ? id.metal : M.trim, { g: r.newGroup() });
      // blade
      const bladePts = o >= 2
        ? [1, -W * 0.9, 2.2, -W * 1.25, L * 0.78, -W, L, 0, L * 0.78, W, 2.2, W * 1.25, 1, W * 0.9]
        : [1, -W, L * 0.84, -W, L, 0, L * 0.84, W, 1, W];
      if (o >= 3) bladePts.splice(4, 0, L * 0.45, -W - 0.7, L * 0.52, -W);
      const bg = r.newGroup();
      r.poly(rpoly(h, a, bladePts), M.blade, { g: bg, sh: steel(c, L, W) });
      // fuller (glowing rune core at A/S) + edge light
      r.capsule(...P(2.4), ...P(L * 0.72), o >= 2 ? 0.38 : 0.22, 0.14, glow ? M.rune : M.blade, { clip: M.blade, line: -1, level: glow ? undefined : 1 });
      r.capsule(...P(1.5, -W * 0.72), ...P(L * 0.84, -W * 0.72), 0.16, 0.1, M.blade, { clip: M.blade, line: -1, level: 4 });
      if (o >= 3) for (const u of [0.32, 0.5, 0.66]) r.poly(starPts(...P(L * u), 0.5, 0.18, 4, -90 + a), M.energyCore, { clip: M.rune, line: -1 });
      if (gear.tier >= 3) glint(c, ...P(L * glintAt(c), -W * 0.5), 0.35 + gear.tier * 0.09);
      if (gear.tier === 0) for (const u of [0.35, 0.6]) r.stroke(...P(L * u, W), ...P(L * u + 0.5, W * 0.35), 0.16, 0.05, kit.mats[id.ink]!.ramp[1], 0.6); // nicks of a worn starter blade
      // guard
      const gg = r.newGroup();
      if (o === 0) r.poly(rpoly(h, a, [0.3, -2.6, 1.3, -2.6, 1.3, 2.6, 0.3, 2.6]), id.metal, { g: gg });
      else if (o === 1) {
        r.poly(rpoly(h, a, [0.2, -3.0, 1.5, -3.2, 1.5, 3.2, 0.2, 3.0]), M.trim, { g: gg });
        r.ellipse(...P(0.85, -3.3), 0.65, 0.65, M.trim, { g: gg });
        r.ellipse(...P(0.85, 3.3), 0.65, 0.65, M.trim, { g: gg });
      } else {
        const k = o === 3 ? 1.35 : 1;
        // winged quillons sweeping toward the tip
        r.poly(wp(c, 0, [-0.2, -1.4, 1.2, -2.2 * k, 2.4, -4.6 * k, 3.6, -5.2 * k, 2.4, -3.0 * k, 1.8, -1.2, 1.8, 1.2, 2.4, 3.0 * k, 3.6, 5.2 * k, 2.4, 4.6 * k, 1.2, 2.2 * k, -0.2, 1.4]), M.trim, { g: gg });
        if (o === 3) {
          r.poly(wp(c, 0, [0.6, -2.4, 1.4, -6.6, 2.6, -5.8, 1.6, -2.0]), M.trimDk, { g: r.newGroup() });
          r.poly(wp(c, 0, [0.6, 2.4, 1.4, 6.6, 2.6, 5.8, 1.6, 2.0]), M.trimDk, { g: r.newGroup() });
        }
        gem(c, ...P(1.0), 0.9 * k, r.newGroup(), false);
      }
      break;
    }
    case 'staff': {
      const top = 12 * Math.min(s, 1.3);
      const shaftM = o === 0 ? id.wood : M.shaft;
      r.capsule(...P(-8 * Math.min(s, 1.25)), ...P(top), 0.85, 0.95, shaftM, { g });
      if (o >= 1) {
        for (const u of [-6, top - 2.2]) r.capsule(...P(u), ...P(u + 0.9), 1.15, 1.15, M.trim, { g: r.newGroup() });
        if (o >= 2) for (let u = 0; u < top - 4; u += 2.4) r.capsule(...P(u, -0.9), ...P(u + 1.2, 0.9), 0.18, 0.18, M.trim, { clip: shaftM, line: -1 });
      }
      const T = P(top + 3.2 * Math.min(s, 1.2));
      if (o === 0) {
        r.ellipse(...P(top + 0.6), 1.6, 1.6, id.wood, { g: r.newGroup() });
        r.ellipse(...P(top + 1.2, -0.4), 1.0, 1.0, M.gem, { g: r.newGroup() });
        break;
      }
      if (o >= 3) {
        // halo ring with spikes behind the orb
        const R = 4.6;
        r.ellipse(T[0], T[1], R + 0.2, R + 0.2, M.energy, { g: r.newGroup(), line: -1 });
        for (let i = 0; i < 8; i++) {
          const an = rad(i * 45 + a);
          const ca = Math.cos(an), sa = Math.sin(an), long = i % 2 ? 1.6 : 2.8;
          r.poly([T[0] + ca * R - sa * 0.8, T[1] + sa * R + ca * 0.8, T[0] + ca * (R + long), T[1] + sa * (R + long), T[0] + ca * R + sa * 0.8, T[1] + sa * R - ca * 0.8], M.trim, { g: r.newGroup() });
        }
        const rg = r.newGroup();
        for (let i = 0; i < 16; i++) {
          const a0 = rad(i * 22.5), a1 = rad((i + 1) * 22.5);
          r.capsule(T[0] + Math.cos(a0) * R, T[1] + Math.sin(a0) * R, T[0] + Math.cos(a1) * R, T[1] + Math.sin(a1) * R, 0.6, 0.6, M.trim, { g: rg, line: -1 });
        }
      }
      // crescent claws cradling the orb
      const k = o >= 3 ? 1.3 : 1.0;
      for (const sd of [-1, 1]) {
        r.poly(wp(c, top - 0.5, [0, sd * 0.6, 1.6, sd * 2.6 * k, 3.6, sd * 3.2 * k, 5.8, sd * 2.2 * k, 6.6, sd * 0.8 * k, 5.2, sd * 1.6 * k, 3.4, sd * 2.0 * k, 1.6, sd * 1.4, 0.6, sd * 0.2], Math.min(s, 1.3)), M.trim, { g: r.newGroup() });
      }
      // orb
      const orbR = 1.7 + o * 0.35;
      if (glow) r.ellipse(T[0], T[1], orbR + 1.0, orbR + 1.0, M.energy, { g: r.newGroup(), line: -1 });
      r.ellipse(T[0], T[1], orbR, orbR, glow ? M.gemE : M.gem, { g: r.newGroup() });
      r.px(T[0] - orbR * 0.4, T[1] - orbR * 0.45, glow ? M.gemE : M.gem, 4, { r: orbR * 0.3 });
      // depth inside the orb: light caught opposite the highlight, a swirl that turns with the staff
      if (o >= 1) {
        const rp = r.mats[glow ? M.gemE : M.gem]!.ramp, q = rad(a * 2 + pose.sway * 20);
        r.dab(T[0] + orbR * 0.25, T[1] + orbR * 0.3, orbR * 0.62, orbR * 0.55, rp[4], 0.55, { soft: 1 });
        r.stroke(T[0] + Math.cos(q) * orbR * 0.6, T[1] + Math.sin(q) * orbR * 0.6, T[0] - Math.cos(q) * orbR * 0.35, T[1] - Math.sin(q) * orbR * 0.35, 0.12, 0.3, rp[1], 0.45, { soft: 0.8 });
        r.dab(T[0] - orbR * 0.38, T[1] - orbR * 0.42, orbR * 0.3, orbR * 0.22, [255, 255, 255], 0.95, { rot: -35 });
      }
      if (gear.tier >= 4) glint(c, T[0] - orbR * 0.4, T[1] - orbR * 0.45, 0.3 + gear.tier * 0.08);
      // ribbon tassel under the head
      if (o >= 2) {
        const b = P(top - 1.4, -1.0);
        streamer(r, flow(b[0], b[1], 3.8, 0.4, pose.sway, pose.lift, { N: 5 }), 0.35, 0.55, id.acc, { g: r.newGroup() });
        streamer(r, flow(b[0], b[1], 4.6, 0.05, pose.sway, pose.lift, { N: 5 }), 0.35, 0.55, id.acc, { g: r.newGroup(), bias: -0.1 });
      }
      break;
    }
    case 'scythe': {
      const top = 15 * Math.min(s, 1.25);
      const shaftM = o === 0 ? id.wood : M.shaft;
      r.capsule(...P(-8), ...P(top + 1), 0.85, 0.85, shaftM, { g });
      if (o >= 1) for (const u of [-6.5, top - 1]) r.capsule(...P(u), ...P(u + 1), 1.15, 1.15, M.trim, { g: r.newGroup() });
      const t = P(top);
      const bs = Math.min(s, 1.35) * (o >= 3 ? 1.08 : 1);
      if (o >= 3) {
        const ep: number[] = [];
        for (let i = 0; i <= 8; i++) { const k = i / 8; ep.push(...along(t, a, 2.6 - k * 2 - k * k * 5.5, -k * 16.5 * bs)); }
        for (let i = 8; i >= 0; i--) { const k = i / 8; ep.push(...along(t, a, -3.6 - k * 1.2 - k * k * 3.6, -k * 14.2 * bs)); }
        r.poly(ep, M.energy, { g: r.newGroup(), line: -1 });
      }
      const pts: number[] = [];
      for (let i = 0; i <= 8; i++) { const k = i / 8; pts.push(...along(t, a, 1.5 - k * 2 - k * k * 5, -k * 15 * bs)); }
      for (let i = 8; i >= 0; i--) { const k = i / 8; pts.push(...along(t, a, -2.6 - k * 1.2 - k * k * 3.4, -k * 13 * bs)); }
      r.poly(pts, M.blade, { g: r.newGroup(), sh: crescent(c, t, a, bs) });
      // spine trim along the back + glowing edge
      if (o >= 2) {
        const sp: number[] = [];
        for (let i = 0; i <= 8; i++) { const k = i / 8; sp.push(...along(t, a, 1.5 - k * 2 - k * k * 5, -k * 15 * bs)); }
        for (let i = 8; i >= 0; i--) { const k = i / 8; sp.push(...along(t, a, 0.4 - k * 2 - k * k * 4.6, -k * 14.6 * bs)); }
        r.poly(sp, M.trim, { clip: M.blade, line: -1 });
      }
      const ed: number[] = [];
      for (let i = 1; i <= 7; i++) { const k = i / 8; ed.push(...along(t, a, -2.2 - k * 1.2 - k * k * 3.4, -k * 13 * bs)); }
      for (let i = 0; i + 3 < ed.length; i += 2) r.capsule(ed[i], ed[i + 1], ed[i + 2], ed[i + 3], 0.22, 0.22, glow ? M.rune : M.blade, { clip: M.blade, line: -1, level: glow ? undefined : 4 });
      if (gear.tier >= 3) { const k = 0.25 + glintAt(c) * 0.6; glint(c, ...along(t, a, -1.4 - k * 1.6 - k * k * 4.2, -k * 14 * bs), 0.35 + gear.tier * 0.09); }
      // collar + counter spike
      if (o >= 1) r.poly(rpoly(t, a, [-1, -1.6, 2.4, -1.4, 3.4, 0, 2.4, 1.4, -1, 1.6]), M.trim, { g: r.newGroup() });
      if (o >= 2) {
        r.poly(rpoly(t, a, [0.5, 1.2, 4.2, 4.2, 1.4, 1.6]), M.blade, { g: r.newGroup() });
        gem(c, t[0], t[1], 0.8, r.newGroup(), false);
      } else r.ellipse(t[0], t[1], 1.2, 1.2, o === 0 ? id.metal : M.trim, { g: r.newGroup() });
      break;
    }
    case 'hammer': {
      const hs2 = Math.min(1.3, s * (1 + o * 0.05));
      r.capsule(...P(-4), ...P(9 * Math.min(s, 1.1)), 1.0, 1.0, o === 0 ? id.wood : M.shaft, { g });
      if (o >= 1) for (let i = 0; i < 3; i++) r.capsule(...P(-3 + i * 1.2, -1), ...P(-2.6 + i * 1.2, 1), 0.16, 0.16, M.trim, { clip: o === 0 ? id.wood : M.shaft, line: -1 });
      const u0 = 8.5 * Math.min(s, 1.1);
      const hw = 3.8 * hs2, hl = 4.4 * hs2;
      if (o >= 3) r.poly(wp(c, u0, [-1.6, -hw - 1.2, hl + 1.6, -hw - 1.2, hl + 1.6, hw + 1.2, -1.6, hw + 1.2]), M.energy, { g: r.newGroup(), line: -1 });
      // wings on the sides of the head (A/S)
      if (o >= 2) for (const sd of [-1, 1]) r.poly(wp(c, u0, [hl * 0.2, sd * hw, hl * 0.5, sd * (hw + 3.2 * hs2), hl * 0.95, sd * (hw + 2.2 * hs2), hl * 0.8, sd * hw]), M.trim, { g: r.newGroup() });
      const hg = r.newGroup();
      r.poly(wp(c, u0, [0, -hw, hl, -hw, hl, hw, 0, hw]), o === 0 ? id.metal : M.blade, { g: hg });
      if (gear.tier >= 3) glint(c, ...P(u0 + hl * 0.8, -hw * 0.55), 0.35 + gear.tier * 0.08);
      // end caps
      if (o >= 1) for (const sd of [-1, 1]) r.poly(wp(c, u0, [-0.4, sd * hw, hl + 0.4, sd * hw, hl + 0.4, sd * (hw - 1.3), -0.4, sd * (hw - 1.3)]), M.trim, { g: r.newGroup() });
      // centre band + gem / rune
      r.poly(wp(c, u0, [hl * 0.36, -hw + 1.3, hl * 0.64, -hw + 1.3, hl * 0.64, hw - 1.3, hl * 0.36, hw - 1.3]), o === 0 ? id.metal : glow ? M.rune : M.trimDk, { clip: o === 0 ? id.metal : M.blade, line: -1, level: o === 0 ? 1 : undefined });
      if (o >= 2) gem(c, ...P(u0 + hl / 2), 1.0 + o * 0.15, r.newGroup());
      if (o >= 3) r.poly(wp(c, u0, [hl, -1.0, hl + 3.2, 0, hl, 1.0]), M.trim, { g: r.newGroup() });
      break;
    }
    case 'pan': {
      const ps = s * 0.95;
      r.capsule(...P(-2), ...P(5), 0.9, 0.8, id.ink, { g });
      if (o >= 2) gem(c, ...P(-2.6), 0.6, r.newGroup());
      const ring = (ra: number, rb: number, off: number) => {
        const pts: number[] = [];
        for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; pts.push(...P(5 + 5 * ps + Math.cos(t) * ra, off + Math.sin(t) * rb)); }
        return pts;
      };
      r.poly(ring(5.2 * ps, 3.6 * ps, 0), o >= 1 ? M.trim : id.ink, { g: r.newGroup() });
      r.poly(ring(4.4 * ps, 2.9 * ps, -0.2), id.ink, { g: r.newGroup(), line: -1 });
      r.poly(ring(3.6 * ps, 2.3 * ps, -0.4), glow ? M.rune : id.metal, { g: r.newGroup(), line: -1, bias: -0.3 });
      const sh = P(5 + 6.2 * ps, -1.4); r.px(sh[0], sh[1], id.metal, 4, { g });
      break;
    }
    case 'claws': {
      const n = o >= 3 ? 4 : 3;
      const len = (6.0 + o * 1.0) * Math.min(s, 1.25);
      if (o >= 1) r.ellipse(...P(0.4, 0.1), 1.9, 1.6, o >= 2 ? M.plate : id.leather, { g: r.newGroup() });
      for (let k = 0; k < n; k++) {
        const v = (k - (n - 1) / 2) * 1.25;
        const s0 = P(1.2, v);
        const tip = P(len - Math.abs(v) * 0.8, v * 1.7 - 1.4);
        const mid = P(len * 0.55, v * 1.4 + 0.5);
        const pts = lockPts(s0[0], s0[1], tip[0], tip[1], 0.75 + o * 0.08, (mid[0] - (s0[0] + tip[0]) / 2) * 0 - 0.9, 0);
        if (o >= 3) r.poly(lockPts(s0[0], s0[1], tip[0], tip[1], 1.4, -0.9, 0.2), M.energy, { g: r.newGroup(), line: -1 });
        r.poly(pts, M.blade, { g: r.newGroup() });
        if (glow) r.capsule(...P(2, v), ...P(len * 0.7, v * 1.6 - 0.9), 0.14, 0.08, M.rune, { clip: M.blade, line: -1 });
      }
      if (o >= 2) gem(c, ...P(0.6, 0.1), 0.6, r.newGroup());
      break;
    }
    case 'shuriken': {
      const R = (2.8 + o * 0.45) * Math.min(s, 1.35);
      const at: V2 = pose.thrown === undefined || pose.thrown <= 0 ? [h[0] + 1, h[1] - 1] : [h[0] + 4 + pose.thrown * 14, h[1] - 2];
      const spin = a + (pose.thrown ?? 0) * 180;
      if (pose.thrown && pose.thrown > 0) r.line(at[0] - R - 1, at[1], at[0] - R - 6, at[1], id.smear, 3);
      drawStar(c, at[0], at[1], R, spin);
      break;
    }
    case 'bow': {
      const draw = pose.bow ?? 0;
      const bl = 11 * Math.min(s, 1.35);
      const limbM = o >= 2 ? M.shaft : id.wood;
      const top = P(bl, -2), bot = P(-bl, -2);
      const mid1 = P(bl * 0.55, 1.6), mid2 = P(-bl * 0.55, 1.6);
      r.capsule(h[0], h[1], mid1[0], mid1[1], 1.0, 0.9, limbM, { g });
      r.capsule(mid1[0], mid1[1], top[0], top[1], 0.9, 0.55, limbM, { g });
      r.capsule(h[0], h[1], mid2[0], mid2[1], 1.0, 0.9, limbM, { g });
      r.capsule(mid2[0], mid2[1], bot[0], bot[1], 0.9, 0.55, limbM, { g });
      if (o >= 1) {
        r.capsule(...P(-1.6, 0.4), ...P(1.6, 0.4), 1.2, 1.2, M.trim, { g: r.newGroup() });
        for (const m of [mid1, mid2]) r.ellipse(m[0], m[1], 0.7, 0.7, M.trim, { g: r.newGroup() });
      }
      if (o >= 2) {
        // winged limb tips
        for (const sd of [1, -1]) {
          const tp = P(sd * bl, -2), base = P(sd * bl * 0.7, 0.2);
          r.poly(lockPts(base[0], base[1], ...P(sd * (bl + 2.6), 2.6), 1.2, sd * 0.8, 0.1), M.trim, { g: r.newGroup() });
          r.ellipse(tp[0], tp[1], 0.6, 0.6, M.trim, { g: r.newGroup() });
        }
        gem(c, ...P(0, 1.2), 0.7, r.newGroup());
      }
      const pull: V2 = draw > 0 ? [S.hB[0], S.hB[1]] : P(0, -2 - draw);
      const strM = glow ? M.rune : id.white;
      r.line(top[0], top[1], pull[0], pull[1], strM, 3, { g });
      r.line(pull[0], pull[1], bot[0], bot[1], strM, 3, { g });
      if (draw > 0.3) {
        r.line(pull[0], pull[1], h[0] + 5, h[1], glow ? M.rune : id.wood, 3, { g });
        if (glow) r.poly(starPts(h[0] + 5.5, h[1], 1.2, 0.4, 4, 0), M.energyCore, { g: c.G.fx, line: -1 });
        else { r.px(h[0] + 5, h[1], id.metal, 4); r.px(h[0] + 6, h[1], id.metal, 3); }
      }
      break;
    }
    case 'book': {
      const open = pose.bookOpen ?? 0;
      const k = Math.min(s, 1.12);
      const p = along(h, 0, 2.5, 1.5);
      const cover = o >= 2 ? id.primDark : id.prim;
      if (open > 0.4) {
        r.poly([p[0] - 5 * k, p[1] - 1, p[0], p[1] + 0.5, p[0] + 5 * k, p[1] - 1, p[0] + 5 * k, p[1] + 2.5, p[0], p[1] + 3.5, p[0] - 5 * k, p[1] + 2.5], cover, { g });
        r.poly([p[0] - 4.5 * k, p[1] - 1.6, p[0], p[1] - 0.2, p[0] + 4.5 * k, p[1] - 1.6, p[0] + 4.5 * k, p[1] + 1.6, p[0], p[1] + 2.6, p[0] - 4.5 * k, p[1] + 1.6], id.white, { g, line: 1 });
        r.line(p[0], p[1] - 0.2, p[0], p[1] + 2.4, id.white, 1, { g });
        const rm = glow ? M.rune : id.glowE;
        r.px(p[0] - 2.5 * k, p[1] + 0.5, rm, 4); r.px(p[0] + 2.5 * k, p[1] + 0.5, rm, 4);
        if (o >= 3) for (let i = 0; i < 3; i++) r.poly(starPts(p[0] - 3 + i * 3, p[1] - 4 - (i % 2) * 1.5, 0.9, 0.3, 4, -90), M.rune, { g: c.G.fx, line: -1 });
      } else {
        const w = 6.2 * k, ht = 7.8 * k;
        r.rect(p[0] - w / 2, p[1] - ht / 2 - 0.2, w, ht, cover, { g });
        r.rect(p[0] + w / 2 - 1, p[1] - ht / 2 + 0.3, 1.2, ht - 1, id.white, { g, line: -1 });
        if (o >= 1) {
          // metal corners
          for (const [cx, cy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
            const x = p[0] + cx * (w / 2 - 0.2), y = p[1] - 0.2 + cy * (ht / 2 - 0.2);
            r.poly([x, y, x - cx * 1.6, y, x, y - cy * 1.6], M.trim, { g: r.newGroup() });
          }
        }
        if (o >= 2) {
          r.poly(starPts(p[0] - 0.4, p[1] - 0.2, 2.0 * k, 0.9 * k, 4, -90), M.trim, { g: r.newGroup() });
          gem(c, p[0] - 0.4, p[1] - 0.2, 0.7, r.newGroup(), false);
          r.rect(p[0] + w / 2 - 0.6, p[1] - 0.8, 1.4, 1.6, M.trim, { g: r.newGroup() });
        } else r.rect(p[0] - 1.5, p[1] - 1.5, 2.5, 2.5, o === 0 ? id.leather : M.trim, { g, line: -1 });
        if (o >= 3) r.ellipse(p[0] - 0.4, p[1] - 0.2, w * 0.7, ht * 0.62, M.energy, { g: c.G.fx, line: -1, under: true });
      }
      break;
    }
  }
}

function drawStar(c: GCtx, x: number, y: number, R: number, ang: number) {
  const { r, gk, kit } = c;
  const o = gk.gear.weaponOrnate;
  const pts: number[] = [];
  const n = o >= 2 ? 4 : 4;
  for (let i = 0; i < n * 2; i++) {
    const a = rad(ang + i * (180 / n)), rr = i % 2 === 0 ? R : R * (o >= 2 ? 0.3 : 0.38);
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  if (o >= 3) r.ellipse(x, y, R * 0.95, R * 0.95, gk.m.energy, { g: r.newGroup(), line: -1 });
  // every arm is a ridge: one facet lit, one in shade
  const step = 360 / n;
  r.poly(pts, gk.m.blade, { g: c.G.wpn, sh: (px, py) => {
    const d = (((Math.atan2(py - y, px - x) * 180) / Math.PI - ang) % step + step * 1.5) % step - step / 2;
    return d > 0 ? 0.42 + Math.hypot(px - x, py - y) * 0.03 : 0.8;
  } });
  if (gk.gear.tier >= 3) glint(c, x + Math.cos(rad(ang + 180)) * R * 0.62, y + Math.sin(rad(ang + 180)) * R * 0.62, 0.3 + gk.gear.tier * 0.07);
  if (o >= 1) {
    r.ellipse(x, y, R * 0.36, R * 0.36, gk.m.trim, { g: r.newGroup() });
    if (o >= 2) gem(c, x, y, R * 0.2, r.newGroup(), false);
    else r.ellipse(x, y, R * 0.14, R * 0.14, kit.id.ink, { g: r.newGroup() });
  } else r.px(x, y, kit.id.ink, 1);
  if (gk.gear.glow) for (let i = 0; i < n; i++) {
    const a = rad(ang + i * (360 / n));
    r.capsule(x + Math.cos(a) * R * 0.4, y + Math.sin(a) * R * 0.4, x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8, 0.14, 0.06, gk.m.rune, { clip: gk.m.blade, line: -1 });
  }
}

/** Knuckles / gauntlets for the fists weapon — drawn over the hand. */
export function drawGearKnuckles(c: GCtx, side: 'F' | 'B') {
  const { r, S, kit, gk, app } = c;
  if (app.weapon !== 'fists') return;
  const o = gk.gear.weaponOrnate;
  if (o === 0) return;
  const h = side === 'F' ? S.hF : S.hB;
  const L = kit.body.limb;
  const rr = L * 1.05;
  const bias = side === 'B' ? -0.12 : 0.04;
  // slim gauntlet: rank shows in the spikes / gem, not in bulk (keeps the chibi silhouette clean)
  const k = Math.min(gk.gear.weaponScale, 1.15) * 0.8;
  // cuff
  r.ellipse(h[0] - 0.6, h[1] - 0.2, rr * 0.8, rr * 0.9, o >= 2 ? gk.m.plate : kit.id.leather, { g: r.newGroup(), bias });
  // knuckle plate
  const g = r.newGroup();
  r.capsule(h[0] + rr * 0.75, h[1] - rr * 0.7, h[0] + rr * 0.85, h[1] + rr * 0.75, 0.6 * k, 0.6 * k, o >= 2 ? gk.m.trim : kit.id.strap, { g, bias });
  if (o >= 2) for (let i = 0; i < 3; i++) {
    const y = h[1] - rr * 0.6 + i * rr * 0.6, x = h[0] + rr * 0.95;
    r.poly([x, y - 0.45, x + 1.1 * k + (o >= 3 ? 0.5 : 0), y, x, y + 0.45], o >= 3 ? gk.m.blade : gk.m.trimDk, { g: r.newGroup(), bias });
  }
  if (o >= 3 && side === 'F') gem(c, h[0] - 0.6, h[1] - 0.2, 0.6, r.newGroup(), false);
}
