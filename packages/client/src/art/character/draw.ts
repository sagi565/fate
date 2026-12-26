// ---------------------------------------------------------------------------
// Paper-doll renderer: draws ONE pose of a character into a Raster.
// Facing right; the client flips for facing left.
// Layer order (back -> front): back accessories, back hair, back arm, legs,
// torso/outfit, neck accessories, head, face, hair, headwear, mask,
// front arm, weapon, hand, effects.
// Parts live in hair.ts, face.ts, headwear.ts; the design-v2 detail layer
// (sleeves, collar, trim, emblem, wrists, feet...) comes from kit.style.
// ---------------------------------------------------------------------------
import type { Appearance } from '@fate/shared';
import { Raster } from '../core/raster';
import { Kit } from './kit';
import { Pose } from './pose';
import { rng } from '../core/rng';
import { Ctx, Skel, DrawOpts, Side, V2, rad, arc, starPts, withHead, flow, panel, streamer, crease } from './ctx';
import { drawHair, drawHairBack } from './hair';
import { drawFace, FACE } from './face';
import { drawHeadwear, capsHair } from './headwear';
import { gearKitOf } from './gear/mats';
import { GCtx, drawGearBackPiece, drawGearTailsBack, drawGearShoulder, drawGearChest, drawGearForearm, drawGearLeg, drawGearHead, drawGearSparkles, hemPts, band } from './gear/body';
import { drawCutTorso, drawWearBack, drawWearBall, drawWearEyes, patternCol, spritePen } from './wear';
import { CUT_SPEC, drawPattern } from '../wear/garments';
import { drawGearWeapon, drawGearKnuckles } from './gear/weapons';

export type { DrawOpts } from './ctx';

export const FRAME_W = 48;
export const FRAME_H = 64;
export const ANCHOR_X = 24;
export const ANCHOR_Y = 61;
/** Body scale inside the (unchanged) 48×64 frame: a bit larger reads better on screen. */
export const CHAR_SCALE = 1.1;

function arm(s: [number, number], a: number, e: number, up: number, fo: number) {
  const el: [number, number] = [s[0] + Math.sin(rad(a)) * up, s[1] + Math.cos(rad(a)) * up];
  const f = a - e;
  const h: [number, number] = [el[0] + Math.sin(rad(f)) * fo, el[1] + Math.cos(rad(f)) * fo];
  return { el, h };
}

function leg(hip: [number, number], foot: [number, number], t: number, s: number) {
  let dx = foot[0] - hip[0], dy = foot[1] - hip[1];
  let D = Math.hypot(dx, dy);
  const max = t + s - 0.05;
  if (D > max) { dx *= max / D; dy *= max / D; D = max; }
  const f: [number, number] = [hip[0] + dx, hip[1] + dy];
  const phi = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (t * t + D * D - s * s) / (2 * t * D || 1)));
  const al = Math.acos(cosA);
  const k: [number, number] = [hip[0] + Math.cos(phi - al) * t, hip[1] + Math.sin(phi - al) * t];
  return { k, f };
}

export function skeleton(kit: Kit, pose: Pose): Skel {
  const B = kit.body;
  // pose offsets are authored for the classic 11-unit legs; scale them to this body
  const ls = B.leg / 11;
  const hipY = -B.leg + pose.y * ls;
  const neckY = hipY - B.torso;
  // chibi: the big head's chin hangs below the neck, so the arms join the body just
  // under it (side view) — the shoulder gear and the arm then read beside the chest, not on the face
  const shY = neckY + (pose.view === 'back' ? 2 : 2.9);
  const back = pose.view === 'back';
  const sF: [number, number] = back ? [B.sh * 0.9, shY] : [B.sh * 0.5, shY];
  const sB: [number, number] = back ? [-B.sh * 0.9, shY] : [-B.sh * 0.72, shY];
  const aF = raise(sF, arm(sF, pose.aF[0], pose.aF[1], B.upper, B.fore));
  const aB = raise(sB, arm(sB, pose.aB[0], pose.aB[1], B.upper, B.fore));
  const hipF: [number, number] = [B.hip * 0.3, hipY];
  const hipB: [number, number] = [-B.hip * 0.4, hipY];
  // chibi legs: the stride targets are authored for the old long legs, so scale them down
  const lF = leg(hipF, [pose.lF[0] * ls + 0.8, pose.lF[1] * ls], B.leg * 0.52, B.leg * 0.52);
  const lB = leg(hipB, [pose.lB[0] * ls - 0.8, pose.lB[1] * ls], B.leg * 0.52, B.leg * 0.52);
  const hk = B.headScale;
  return {
    hipY, neckY, shY, hx: 1 + pose.head[0], hy: neckY - 6.4 * hk + 1.2 + pose.head[1], hk,
    sF, eF: aF.el, hF: aF.h, sB, eB: aB.el, hB: aB.h,
    hipF, kF: lF.k, fF: lF.f, hipB, kB: lB.k, fB: lB.f,
    armFBehind: !back && aF.up > 0.35,
  };
}

/**
 * Chibi overhead reach: short arms raised straight up would end in front of the big
 * face, so an arm pointing upward stretches (it is drawn behind the head) until the
 * hand clears the top of the head — the classic chibi "hand pops over the head" read.
 */
function raise(s: [number, number], a: { el: [number, number]; h: [number, number] }) {
  const vx = a.h[0] - s[0], vy = a.h[1] - s[1], L = Math.hypot(vx, vy) || 1;
  const upness = -vy / L; // 1 = straight up
  const t = Math.max(0, Math.min(1, (upness - 0.5) / 0.42));
  const up = t * t * (3 - 2 * t);
  const k = 1 + up * 1.45;
  return {
    el: [s[0] + (a.el[0] - s[0]) * k, s[1] + (a.el[1] - s[1]) * k] as [number, number],
    h: [s[0] + vx * k, s[1] + vy * k] as [number, number],
    up,
  };
}

export function drawCharacter(r: Raster, kit: Kit, app: Appearance, pose: Pose, o: DrawOpts) {
  const elements = o.flags.filter((f) => f.startsWith('elem:')).map((f) => f.slice(5));
  const gk = gearKitOf(kit, app, o.rank, elements, o.rankPower ?? 50);
  r.mats = gk.mats;
  r.paint = { sheen: Math.sin(pose.wpn * 0.02 + pose.lean * 3 + pose.y * 0.35 + pose.sway * 0.45), flesh: kit.flesh, bounce: kit.bounce };
  r.setT({ ox: ANCHOR_X + pose.x, oy: ANCHOR_Y, sx: pose.sx * CHAR_SCALE, sy: pose.sy * CHAR_SCALE, shear: pose.lean * 0.42 });
  const S = skeleton(kit, pose);
  const back = pose.view === 'back';
  const G = {
    backAcc: r.newGroup(), hairBack: r.newGroup(), armB: r.newGroup(), legB: r.newGroup(), legF: r.newGroup(),
    torso: r.newGroup(), skirt: r.newGroup(), neck: r.newGroup(), head: r.newGroup(), hair: r.newGroup(),
    hat: r.newGroup(), armF: r.newGroup(), wpn: r.newGroup(), fx: r.newGroup(),
  };
  const st = kit.style;
  const ctx: GCtx = {
    r, kit, app, pose, S, G, o, back, rand: rng(o.seed), st,
    hs: app.hairStyle, capped: capsHair(app, st.headVariant), gk,
  };

  if (!back) { drawGearBackPiece(ctx); drawBackAccessory(ctx); drawWearBack(ctx); }
  if (!back) withHead(ctx, () => drawHairBack(ctx));
  if (!back) {
    drawWeapon(ctx, 'behind');
    drawArm(ctx, 'B');
    drawGearForearm(ctx, 'B');
    drawGearKnuckles(ctx, 'B');
  } else { drawArm(ctx, 'B'); drawArm(ctx, 'F'); }
  if (!back) drawGearTailsBack(ctx);
  drawLeg(ctx, 'B');
  drawGearLeg(ctx, 'B');
  drawLeg(ctx, 'F');
  drawGearLeg(ctx, 'F');
  if (!back) drawGearShoulder(ctx, 'B');
  drawTorso(ctx);
  if (back) drawGearTailsBack(ctx);
  drawCollar(ctx);
  drawNeckAccessory(ctx);
  if (!back) r.shadeEllipse(S.hx + 0.5, S.neckY + 0.6, 4.2, 1.8, -0.3, [G.torso, G.neck]);
  // seen from behind, the long back hair hangs OVER the body
  if (back) withHead(ctx, () => drawHairBack(ctx));
  // a raised front arm goes behind the big head (its hand pops out above it)
  if (S.armFBehind) { drawArm(ctx, 'F'); drawGearForearm(ctx, 'F'); drawHand(ctx, 'F'); drawGearKnuckles(ctx, 'F'); drawFrontShoulder(ctx); }
  // a lowered front arm (idle / walk / most carries) tucks its shoulder under the big chin,
  // MapleStory-style: the arm hangs from beneath the head, only the hand + weapon go on top
  // the scarf wraps the neck UNDER the big head (drawn over the chin it hid the mouth)
  if (app.accessory === 'scarf' && !back) drawScarfFront(ctx);
  const armLow = !back && !S.armFBehind && frontArmLow(S);
  // (the carried weapon too: like MapleStory's stand sprites it passes BEHIND the big head)
  if (armLow) { drawArm(ctx, 'F'); drawGearForearm(ctx, 'F'); drawFrontShoulder(ctx); drawWeapon(ctx, 'front'); }
  withHead(ctx, () => {
    drawHead(ctx);
    drawHair(ctx);
    drawWearEyes(ctx, { n: FACE.eyeN as [number, number], f: FACE.eyeF as [number, number] });
    drawHeadwear(ctx);
    drawGearHead(ctx);
    if (!back) drawMask(ctx);
  });
  if (back) { drawWearBack(ctx); drawBackAccessory(ctx); drawGearBackPiece(ctx); }
  if (!back) {
    if (!S.armFBehind && !armLow) { drawArm(ctx, 'F'); drawGearForearm(ctx, 'F'); drawFrontShoulder(ctx); }
    if (!armLow) drawWeapon(ctx, 'front');
    if (!S.armFBehind) { drawHand(ctx, 'F'); drawGearKnuckles(ctx, 'F'); }
  }
  drawEffects(ctx);
  drawGearSparkles(ctx);
}

/** Chin line of the chibi head (body space). */
export function chinY(S: Skel): number { return S.hy + 7.4 * S.hk; }

/** The front arm hangs low enough to be layered under the head (elbow + hand below the chin). */
function frontArmLow(S: Skel): boolean {
  const cy = chinY(S);
  return S.hF[1] > cy + 0.5 && S.eF[1] > cy - 1.5;
}

function drawFrontShoulder(c: GCtx) {
  if (c.gk.gear.shoulders === 'none') drawPauldron(c);
  else drawGearShoulder(c, 'F');
}

// ============================================================== limbs
/** Sleeve cloth per outfit. */
function clothOf(c: Ctx): number {
  const id = c.kit.id;
  if (c.st.cut) { const a = CUT_SPEC[c.st.cut].arm; return a ? id[a] : id.prim; }
  switch (c.app.outfit) {
    case 'armor': return id.sec;
    case 'cloak': return id.sec;
    case 'vest': return id.light;
    case 'dress': return id.prim;
    case 'fur': return id.fur;
    default: return id.prim;
  }
}

function sleeveMats(c: Ctx): { up: number; lo: number; hand: number; cuff?: number; wide?: boolean; torn?: boolean; edge?: number } {
  const id = c.kit.id, st = c.st;
  const cloth = clothOf(c);
  const sl = st.sleeves;
  const up = sl === 'none' ? id.skin : cloth;
  let lo = sl === 'long' ? (c.app.outfit === 'armor' ? id.metalT : cloth) : id.skin;
  const wide = sl === 'long' && (c.app.outfit === 'robe' || c.app.outfit === 'cloak');
  const hand = st.wrists === 'gloves' ? (c.app.outfit === 'armor' ? id.metalT : id.leather) : id.skin;
  if (c.app.outfit === 'fur' && sl === 'none') lo = id.skin;
  return { up, lo, hand, wide, torn: sl === 'torn', cuff: sl === 'long' ? id.trim : undefined, edge: sl === 'short' || sl === 'torn' ? cloth : undefined };
}

function drawArm(c: Ctx, side: Side) {
  const { r, S, kit } = c;
  const g = side === 'F' ? c.G.armF : c.G.armB;
  const s = side === 'F' ? S.sF : S.sB;
  const e = side === 'F' ? S.eF : S.eB;
  const h = side === 'F' ? S.hF : S.hB;
  const m = sleeveMats(c);
  const L = kit.body.limb + (c.st.cut && c.st.sleeves === 'long' ? Math.min(1, CUT_SPEC[c.st.cut].puff ?? 0) * 0.55 : 0);
  const bias = side === 'B' ? -0.14 : 0.06;
  const broad = c.app.bodyType === 'broad' || c.st.stance === 'heavy';
  r.capsule(s[0], s[1], e[0], e[1], L + 0.25 + (m.up === kit.id.skin && broad ? 0.2 : 0), L, m.up, { g, bias });
  r.capsule(e[0], e[1], h[0], h[1], L, m.wide ? L + 0.9 : L - 0.15, m.lo, { g, bias });
  if (m.edge !== undefined) {
    // short sleeve: a cuff at the end of the upper arm (+ ragged edge when torn)
    const cx = s[0] + (e[0] - s[0]) * 0.72, cy = s[1] + (e[1] - s[1]) * 0.72;
    r.ellipse(cx, cy, L + 0.45, L + 0.35, m.edge, { g, bias });
    if (m.torn) {
      const ax = e[0] - s[0], ay = e[1] - s[1], al = Math.hypot(ax, ay) || 1;
      const nx = -ay / al, ny = ax / al;
      for (const k of [-0.8, 0, 0.8]) r.poly([cx + nx * (k - 0.5) * L, cy + ny * (k - 0.5) * L, cx + nx * (k + 0.5) * L, cy + ny * (k + 0.5) * L, cx + nx * k * L + ax / al * 1.5, cy + ny * k * L + ay / al * 1.5], m.edge, { g, bias, line: -1 });
    } else r.ellipse(cx, cy, L + 0.45, L + 0.35, kit.id.trim, { g, clip: m.edge, line: -1, keep: (lx, ly) => (lx - s[0]) * (e[0] - s[0]) + (ly - s[1]) * (e[1] - s[1]) > ((e[0] - s[0]) ** 2 + (e[1] - s[1]) ** 2) * 0.78 });
  }
  if (m.cuff !== undefined) {
    const t = 0.78;
    const cx = e[0] + (h[0] - e[0]) * t, cy = e[1] + (h[1] - e[1]) * t;
    r.ellipse(cx, cy, (m.wide ? L + 1 : L) * 0.9, (m.wide ? L + 1 : L) * 0.9, m.cuff, { g, bias });
  }
  drawWrist(c, side, e, h, g, bias);
  if (side === 'B' || c.back) drawHand(c, side);
}

/** Wraps / bands / bracers on the forearm (gloves are the hand material). */
function drawWrist(c: Ctx, side: Side, e: V2, h: V2, g: number, bias: number) {
  const { r, kit, st } = c;
  const id = kit.id, L = kit.body.limb;
  const P = (t: number): V2 => [e[0] + (h[0] - e[0]) * t, e[1] + (h[1] - e[1]) * t];
  switch (st.wrists) {
    case 'wraps': {
      const [ax, ay] = P(0.4), [bx, by] = P(0.98);
      r.capsule(ax, ay, bx, by, L + 0.1, L + 0.05, id.white, { g, bias });
      for (let i = 0; i < 4; i++) {
        const [px, py] = P(0.45 + i * 0.14);
        r.capsule(px - 0.9, py - 0.7, px + 0.9, py + 0.4, 0.14, 0.14, id.white, { clip: id.white, line: -1, level: 1 });
      }
      break;
    }
    case 'bands': {
      const [ax, ay] = P(0.68), [bx, by] = P(0.92);
      r.capsule(ax, ay, bx, by, L + 0.45, L + 0.45, id.cloth, { g, bias });
      r.capsule(ax, ay, bx, by, L + 0.45, L + 0.45, id.cloth, { clip: id.cloth, line: -1, level: 3, keep: (lx, ly) => (lx - ax) * (bx - ax) + (ly - ay) * (by - ay) < ((bx - ax) ** 2 + (by - ay) ** 2) * 0.25 });
      break;
    }
    case 'bracers': {
      const [ax, ay] = P(0.32), [bx, by] = P(0.9);
      const m = c.app.outfit === 'armor' ? id.metalT : id.leather;
      r.capsule(ax, ay, bx, by, L + 0.35, L + 0.55, m, { g, bias });
      r.ellipse(bx, by, L + 0.55, L + 0.55, id.trim, { g, bias });
      r.capsule(ax, ay, bx, by, 0.18, 0.18, m, { clip: m, line: -1, level: 3 });
      break;
    }
    case 'gloves': {
      const [bx, by] = P(0.82);
      r.ellipse(bx, by, L + 0.4, L + 0.4, id.trim, { g, bias });
      break;
    }
  }
}

function drawHand(c: Ctx, side: Side) {
  const { r, S, kit, app } = c;
  const g = side === 'F' ? c.G.armF : c.G.armB;
  const h = side === 'F' ? S.hF : S.hB;
  const m = sleeveMats(c);
  const big = app.weapon === 'fists';
  const rr = kit.body.limb * (big ? 1.15 : 0.95);
  r.ellipse(h[0] + 0.3, h[1] + 0.2, rr, rr, m.hand, { g, bias: side === 'B' ? -0.1 : 0.05 });
  if (big) {
    // knuckle line + thumb
    r.capsule(h[0] + 1.0, h[1] - rr * 0.6, h[0] + 1.3, h[1] + rr * 0.6, 0.12, 0.12, m.hand, { clip: m.hand, line: -1, level: 1 });
    r.px(h[0] + 1.2, h[1] - 0.6, m.hand, 3, { g });
  }
}

function drawLeg(c: Ctx, side: Side) {
  const { r, S, kit, app, st } = c;
  const g = side === 'F' ? c.G.legF : c.G.legB;
  const hip = side === 'F' ? S.hipF : S.hipB;
  const k = side === 'F' ? S.kF : S.kB;
  const f = side === 'F' ? S.fF : S.fB;
  const L = kit.body.limb;
  const id = kit.id;
  const bias = side === 'B' ? -0.16 : 0;
  let thigh = id.pants, shin = id.pants;
  let tw = L + 0.35, sw = L + 0.1;
  const spec = st.cut ? CUT_SPEC[st.cut] : undefined;
  if (spec) {
    const m = { pants: id.pants, match: id.prim, bare: id.skin, tights: id.primDark, shorts: id.skin }[spec.legs];
    thigh = shin = m;
    if (spec.legs === 'bare') { tw -= 0.3; sw -= 0.35; }
    const p = Math.min(1, spec.puff ?? 0) * 0.55; tw += p; sw += p;
  } else switch (app.outfit) {
    case 'gi': thigh = shin = id.prim; tw += 0.5; sw += 0.5; break;
    case 'armor': shin = id.pants; break;
    case 'dress': thigh = shin = id.skin; tw -= 0.3; sw -= 0.4; break;
    case 'jersey': thigh = id.skin; shin = id.skin; tw -= 0.2; break;
    case 'fur': shin = id.fur; sw += 0.5; break;
  }
  if (st.feet === 'barefoot' && app.outfit === 'fur') shin = id.skin;
  r.capsule(hip[0], hip[1], k[0], k[1], tw, L, thigh, { g, bias });
  r.capsule(k[0], k[1], f[0], f[1] - 1, sw, L - 0.1, shin, { g, bias });
  const P = (t: number): V2 => [k[0] + (f[0] - k[0]) * t, k[1] + (f[1] - 1 - k[1]) * t];
  const toe = c.back ? 0 : 1.3;
  const foot = (m: number, w = 1, hgt = 1) => r.ellipse(f[0] + toe * 0.6, f[1] - 1.1 * hgt, (L + 1.0 + toe * 0.25) * w, L * 0.75 * hgt, m, { g, bias: bias + 0.05 });
  switch (st.feet) {
    case 'boots': {
      const top = app.outfit === 'gi' ? 0.25 : 0.35;
      const [ax, ay] = P(top);
      const bm = app.outfit === 'gi' ? id.cloth : id.leather;
      const bw = app.outfit === 'gi' ? L + 0.55 : sw + 0.3;
      r.capsule(ax, ay, f[0], f[1] - 1.2, bw, L + 0.1, bm, { g, bias });
      foot(bm, 1.0, 1.05);
      r.ellipse(ax, ay + 0.3, bw + 0.25, 0.8, app.outfit === 'gi' ? id.trim : bm, { g, bias: bias + 0.1 }); // cuff
      r.capsule(f[0] - 1.6, f[1] - 0.25, f[0] + 2.6, f[1] - 0.25, 0.35, 0.35, id.sole, { g, line: -1 });
      if (app.outfit === 'gi') r.capsule(ax + 0.2, ay + 1.2, f[0] + 0.6, f[1] - 2, 0.12, 0.12, bm, { clip: bm, line: -1, level: 1 }); // lacing seam
      break;
    }
    case 'sandals': {
      // flat sole, bare foot, a thick instep strap + an ankle strap
      r.ellipse(f[0] + toe * 0.6, f[1] - 0.35, L + 1.25 + toe * 0.25, 0.55, id.strap, { g, bias: bias + 0.05 });
      r.ellipse(f[0] + toe * 0.55, f[1] - 1.25, L + 0.75 + toe * 0.2, L * 0.62, id.skin, { g, bias: bias + 0.05 });
      if (!c.back) r.ellipse(f[0] + 0.6, f[1] - 1.35, 0.75, L * 0.7, id.strap, { clip: id.skin, line: -1 });
      r.capsule(f[0] - 1.3, f[1] - 2.0, f[0] - 0.2, f[1] - 2.3, 0.42, 0.42, id.strap, { g, line: -1 });
      break;
    }
    case 'barefoot': {
      foot(id.skin, 0.9, 0.85);
      if (!c.back) for (let i = 0; i < 3; i++) r.px(f[0] + 1.6 + i * 0.5, f[1] - 1.4 + i * 0.25, id.skin, 1, { g, r: 0.15 });
      break;
    }
    case 'cleats': {
      const [ax, ay] = P(0.15);
      r.capsule(ax, ay, f[0], f[1] - 1.4, sw + 0.25, L + 0.1, id.prim, { g, bias }); // sock
      r.capsule(...P(0.3), ...P(0.42), sw + 0.3, sw + 0.3, id.white, { clip: id.prim, line: -1 });
      foot(id.ink, 1, 1);
      if (!c.back) { r.capsule(f[0] - 0.6, f[1] - 1.6, f[0] + 1.2, f[1] - 0.6, 0.2, 0.2, id.white, { clip: id.ink, line: -1 }); r.capsule(f[0] + 0.4, f[1] - 1.8, f[0] + 2.0, f[1] - 0.8, 0.2, 0.2, id.white, { clip: id.ink, line: -1 }); }
      for (const dx of [-1.2, 0.6, 2.2]) r.px(f[0] + dx, f[1] - 0.2, id.metal, 3, { g, r: 0.3 });
      break;
    }
    case 'greaves': {
      const [ax, ay] = P(0.05);
      r.capsule(ax, ay, f[0], f[1] - 1.4, sw + 0.5, L + 0.3, id.metalT, { g, bias });
      r.ellipse(k[0] + 0.3, k[1], L + 0.5, L + 0.3, id.metalT, { g, bias: bias + 0.05 }); // knee cop
      foot(id.metalT, 1.1, 1.1);
      r.capsule(ax + 0.6, ay + 1, f[0] + 0.8, f[1] - 2.2, 0.18, 0.18, id.metalT, { clip: id.metalT, line: -1, level: 3.6 });
      break;
    }
    default: { // shoes
      foot(app.outfit === 'apron' ? id.ink : id.leather);
      r.capsule(f[0] - 1.6, f[1] - 0.2, f[0] + 2.6, f[1] - 0.2, 0.3, 0.3, id.sole, { g, line: -1 });
    }
  }
}

// ============================================================== torso / outfit
function drawTorso(c: Ctx) {
  const { r, S, kit, app, pose, st } = c;
  const B = kit.body, id = kit.id, g = c.G.torso;
  const n = S.neckY, hp = S.hipY;
  const sh = B.sh, ws = B.waist, hi = B.hip;
  const torsoPts = (pad = 0, bottom = hp + 1.5) => [
    -sh + 1 - pad, n + 0.3 - pad, sh - 1 + pad, n + 0.3 - pad, sh + 0.4 + pad, n + 2.6, ws + pad, hp - 3.2,
    hi + 0.4 + pad, bottom, -hi - 0.4 - pad, bottom, -ws - pad, hp - 3.2, -sh - 0.4 - pad, n + 2.6,
  ];
  const fold = (x0: number, y0: number, x1: number, y1: number, m: number) => crease(r, x0, y0, x1, y1, m);
  r.capsule(S.hx - 0.5, n - 2, 0.5, n + 1, 1.7, 1.9, id.skin, { g, bias: -0.25 });
  if (st.cut) {
    drawCutTorso(c as GCtx, torsoPts);
    if (!c.back && st.emblem !== 'none' && ['tee', 'hoodie', 'bodysuit', 'tank', 'sweater', 'costume'].includes(st.cut)) drawEmblem(c, st.emblem, 1.5, n + (st.cut === 'tee' || st.cut === 'sweater' ? 4.6 : 4.2));
    return;
  }
  r.poly([-hi - 0.3, hp - 1.5, hi + 0.3, hp - 1.5, hi + 0.6, hp + 2.2, -hi - 0.6, hp + 2.2], app.outfit === 'dress' ? id.prim : app.outfit === 'gi' ? id.prim : app.outfit === 'jersey' ? id.sec : id.pants, { g });

  const sway = pose.sway, lift = pose.lift;
  let emblemAt: V2 | null = [2.3, n + 4.6];
  switch (app.outfit) {
    case 'jacket': {
      r.poly(torsoPts(), id.prim, { g });
      r.poly([1.5, n + 1, 3.4, n + 1, 3.0, hp + 1.2, 1.2, hp + 1.2], id.light, { g: g, line: 1 });
      r.poly([-sh + 1.5, n - 0.3, 1.5, n + 0.6, 1.2, n + 3.4, -1, n + 1.8], id.sec, { g: c.G.neck });
      r.poly([3.4, n + 0.6, sh - 0.5, n - 0.3, sh, n + 1.2, 3.5, n + 3.6], id.sec, { g: c.G.neck });
      r.rect(-hi - 0.4, hp - 0.4, hi * 2 + 0.8, 1.6, id.primDark, { g, line: -1, clip: id.prim });
      // trim piping down the opening + hem
      r.capsule(1.3, n + 3, 1.15, hp + 1, 0.22, 0.22, id.trim, { clip: id.prim, line: -1 });
      r.capsule(-hi, hp + 1.05, hi, hp + 1.05, 0.2, 0.2, id.trim, { clip: id.primDark, line: -1 });
      r.px(3.2, n + 5, id.acc, 3); r.px(3.2, n + 7.5, id.acc, 3);
      fold(-2.5, n + 3, -1.5, hp - 2, id.prim);
      emblemAt = [-1.6, n + 4.6];
      break;
    }
    case 'robe': {
      r.poly(torsoPts(), id.prim, { g });
      // layered: long inner skirt + shorter outer layer with trim
      const len = -1.2 - (hp - 1);
      const skirt = (l: number, spread: number, m: number, folds: number, bias: number, hem?: (a: V2, b: V2) => number[]) => {
        const Lp = flow(-hi - 0.6, hp - 1, l, 0.26 * spread, sway, lift, { give: 0.55, wave: 0.03 });
        const Rp = flow(hi + 0.6, hp - 1, l, -0.24 * spread, sway, lift, { give: 0.32, wave: 0.03 });
        panel(r, Lp, Rp, m, { g: c.G.skirt, bias, folds, amp: 0.75, phase: sway * 0.4, hem: hem?.(Lp[Lp.length - 1], Rp[Rp.length - 1]) });
        return [Lp[Lp.length - 1], Rp[Rp.length - 1]];
      };
      const [a0, b0] = skirt(len, 1, id.sec, 3, -0.04);
      band(r, [a0[0], a0[1], b0[0], b0[1]], 1.4, id.trim, id.sec);
      let edge: number[] = [];
      skirt(len * 0.64, 1.05, id.prim, 2.5, 0.02, (a, b) => (edge = hemPts(a[0], a[1], b[0], b[1], 'scallop', 0.9, 3)));
      band(r, edge, 0.8, id.trim, id.prim);
      r.poly([1.2, n + 1, 3.2, n + 1, 3.4, hp - 1, 1.4, hp - 1], id.trim, { g, line: 1 });
      // sash
      r.rect(-ws - 1, hp - 3.6, ws * 2 + 2, 2, id.acc, { g, line: 0 });
      r.px(2, hp - 2.6, id.gold, 4);
      emblemAt = [-1.2, n + 4.2];
      break;
    }
    case 'armor': {
      r.poly(torsoPts(0.4), id.metalT, { g });
      // breastplate: centre ridge, plate seams across the abdomen
      r.capsule(2, n + 2, 2, hp - 3.6, 0.3, 0.2, id.metalT, { clip: id.metalT, line: -1, level: 3.6 });
      for (const t of [0.55, 0.75]) { const y = n + (hp - 3 - n) * t; r.capsule(-ws - 0.2, y + 0.4, ws + 0.4, y, 0.16, 0.16, id.metalT, { clip: id.metalT, line: -1, level: 0.8 }); }
      r.rect(-ws - 0.5, hp - 2.8, ws * 2 + 1, 1.8, id.leather, { g, line: 0 });
      r.px(1.5, hp - 2.2, id.gold, 4);
      // tassets: three overlapping plates
      for (let i = 0; i < 3; i++) {
        const x0 = -hi - 1.2 + i * (hi * 2 + 2.4) / 3, x1 = x0 + (hi * 2 + 2.4) / 3 + 0.4;
        r.poly([x0, hp - 1, x1, hp - 1, x1 + 0.4, hp + 3.4, x0 - 0.2, hp + 3.2], id.metalT, { g: r.newGroup() });
        r.capsule(x0 + 0.3, hp + 2.8, x1, hp + 3.0, 0.2, 0.2, id.trim, { clip: id.metalT, line: -1 });
      }
      r.ellipse(-sh + 0.2, n + 2.2, 3.0, 2.4, id.metalT, { g: c.G.neck });
      emblemAt = [2.6, n + 4.6];
      break;
    }
    case 'gi': {
      r.poly(torsoPts(0.3), id.prim, { g });
      // undershirt in the crossing V + lapels with trim
      r.poly([-0.6, n + 0.1, 3.8, n + 0.1, 1.5, n + 4.6], id.under, { g, line: -1 });
      r.capsule(-0.8, n + 0.3, 1.5, n + 4.8, 0.55, 0.5, id.prim, { g, line: 0 });
      r.capsule(3.9, n + 0.4, 2.0, n + 3.8, 0.5, 0.45, id.prim, { g, line: 0 });
      r.line(-1.5, n + 0.5, 3.5, hp - 3.5, id.prim, 1);
      fold(-3, n + 3.5, -2.2, hp - 3.5, id.prim);
      fold(3.6, n + 5, 4.4, hp - 3.8, id.prim);
      // wide sash with a knot and long tails
      const sm = id.cloth;
      r.rect(-ws - 0.9, hp - 3.8, ws * 2 + 1.8, 2.4, sm, { g, line: 0 });
      r.capsule(-ws - 0.6, hp - 2.6, ws + 0.6, hp - 2.6, 0.12, 0.12, sm, { clip: sm, line: -1, level: 1 });
      r.ellipse(-ws + 0.2, hp - 2.6, 1.1, 1.0, sm, { g: c.G.neck });
      streamer(r, flow(-ws + 0.4, hp - 2.2, 5.6, 0.05, sway, lift, { N: 6 }), 0.6, 0.8, sm, { g: c.G.neck, bias: -0.1 });
      streamer(r, flow(-ws + 0.2, hp - 2.2, 6.8, 0.22, sway, lift, { N: 6 }), 0.65, 0.9, sm, { g: r.newGroup() });
      emblemAt = [-1.8, n + 4.4];
      break;
    }
    case 'cloak': {
      r.poly(torsoPts(), id.sec, { g });
      r.rect(-ws - 0.5, hp - 3, ws * 2 + 1, 1.5, id.leather, { g, line: 0 });
      const bot = hp + 6.5;
      const top = n + 0.4, cl = bot - top;
      const Lp = flow(-sh - 0.8, top, cl, 0.2, sway, lift, { give: 0.6, wave: 0.05 }), Rp = flow(0.5, top, cl - 0.8, 0, sway, lift, { give: 0.15, wave: 0.02 });
      panel(r, Lp, Rp, id.prim, { g: c.G.skirt, folds: 1.6, amp: 0.7, phase: sway * 0.4 + 1 });
      r.poly([3.2, n, sh + 1, n + 1.5, sh + 1.8, bot - 3, 3.6, bot - 2], id.prim, { g: c.G.skirt });
      band(r, Rp.flat(), 0.55, id.trim, id.prim, [-1, 0]);
      r.capsule(3.4, n + 0.5, 3.7, bot - 2.2, 0.25, 0.25, id.trim, { clip: id.prim, line: -1 });
      r.ellipse(1.8, n + 1.5, 1.3, 1.3, id.gold, { g: c.G.neck });
      emblemAt = null;
      break;
    }
    case 'vest': {
      r.poly(torsoPts(), id.light, { g });
      r.poly([-sh - 0.3, n + 0.5, 1.2, n + 0.5, 1.4, hp + 1, -hi - 0.6, hp + 1], id.prim, { g, line: 0 });
      r.poly([3.4, n + 0.5, sh + 0.4, n + 0.8, hi + 0.6, hp + 1, 3.0, hp + 1], id.prim, { g, line: 0 });
      r.capsule(1.25, n + 0.8, 1.35, hp + 0.8, 0.22, 0.22, id.trim, { clip: id.prim, line: -1 });
      r.capsule(3.3, n + 0.8, 3.1, hp + 0.8, 0.22, 0.22, id.trim, { clip: id.prim, line: -1 });
      r.px(-1.5, n + 5, id.acc, 3);
      r.rect(-ws - 0.5, hp - 1.6, ws * 2 + 1, 1.5, id.leather, { g, line: 0 });
      emblemAt = [-2.2, n + 4.2];
      break;
    }
    case 'dress': {
      r.poly(torsoPts(-0.2), id.prim, { g });
      const hem = hp + 7;
      const dl = hem - (hp - 2.2);
      const Lp = flow(-ws, hp - 2.2, dl, 0.4, sway, lift, { give: 0.8, wave: 0.04 }), Rp = flow(ws, hp - 2.2, dl, -0.4, sway, lift, { give: 0.4, wave: 0.04 });
      const a = Lp[Lp.length - 1], b = Rp[Rp.length - 1];
      const edge = hemPts(a[0], a[1], b[0], b[1], 'scallop', 0.7, 5);
      panel(r, Lp, Rp, id.prim, { g: c.G.skirt, folds: 3, amp: 0.85, phase: sway * 0.4, hem: edge });
      const line = [a[0], a[1], b[0], b[1]];
      band(r, line, 0.9, id.light, id.prim, [0, 1]);
      band(r, line, 0.9, id.light, id.prim);
      r.capsule(a[0], a[1] - 1.05, b[0], b[1] - 1.05, 0.24, 0.24, id.trim, { clip: id.prim, line: -1 });
      r.rect(-ws - 0.4, hp - 3.2, ws * 2 + 0.8, 1.4, id.acc, { g, line: 0 });
      r.ellipse(-ws - 0.8, hp - 2.6, 1.4, 1.2, id.acc, { g });
      r.poly([0, n + 0.2, 3.5, n + 0.2, 1.8, n + 2.2], id.skin, { g, line: -1 });
      break;
    }
    case 'fur': {
      r.poly(torsoPts(0.3), id.prim, { g });
      r.rect(-ws - 0.6, hp - 3, ws * 2 + 1.2, 1.8, id.leather, { g, line: 0 });
      r.px(1.5, hp - 2.3, id.bone, 3);
      const hem = hp + 4.5;
      const pts = [-hi - 0.8, hp - 1.2, hi + 0.8, hp - 1.2];
      for (let i = 0; i <= 6; i++) {
        const x = hi + 1.4 - (i / 6) * (hi * 2 + 2.8) - (i > 3 ? sway * 0.4 : 0);
        pts.push(x, hem + (i % 2 ? -1.6 : 0.4));
      }
      r.poly(pts, id.fur, { g: c.G.skirt });
      // stitched seam + a fang charm
      for (let i = 0; i < 4; i++) r.capsule(-1 + i * 0.1, n + 3 + i * 1.6, 0.2 + i * 0.1, n + 3.6 + i * 1.6, 0.12, 0.12, id.leather, { clip: id.prim, line: -1, level: 1 });
      emblemAt = null;
      break;
    }
    case 'apron': {
      r.poly(torsoPts(), id.prim, { g });
      r.poly([-0.6, n + 2.5, 4.2, n + 2.5, 4.6, hp - 2, hi + 1.6, hp + 6, -hi + 0.2, hp + 6, -1.2, hp - 2], id.light, { g: c.G.skirt });
      r.rect(-ws - 0.6, hp - 2.8, ws * 2 + 1.2, 1.3, id.light, { g, line: 0 });
      r.line(-0.6, n + 2.5, -2.5, n + 0.2, id.light, 2);
      r.line(4.2, n + 2.5, 4.2, n + 0.4, id.light, 2);
      r.rect(0.6, hp + 1.5, 3, 1.6, id.light, { g: c.G.skirt, level: 1, line: -1 });
      r.poly([-0.2, n - 0.2, 4, n - 0.2, 2.2, n + 2.8], id.red, { g: c.G.neck });
      emblemAt = [1.9, n + 4.8];
      break;
    }
    case 'jersey': {
      r.poly(torsoPts(0.2), id.prim, { g });
      r.poly([-sh - 0.2, n + 2, -sh + 1.4, n + 2, -ws + 1.2, hp + 1, -hi - 0.4, hp + 1], id.sec, { g, line: -1, clip: id.prim });
      r.poly([0, n - 0.2, 4.2, n - 0.2, 2.1, n + 2.2], id.sec, { g: c.G.neck });
      arc(r, 2.1, n - 1.6, 2.6, 3.6, 40, 140, 0.25, 0.25, id.trim, 3, c.G.neck);
      if (st.emblem !== 'number') drawDigit(c, (c.o.seed % 9) + 1, 1, n + 3.5);
      // shorts with side stripe
      r.poly([-hi - 0.8, hp - 1.3, hi + 0.8, hp - 1.3, hi + 1.4, hp + 4.4, 1.2, hp + 4.4, 0.6, hp + 2.4, -0.2, hp + 4.4, -hi - 1.4, hp + 4.4], id.sec, { g: c.G.skirt });
      r.capsule(hi + 0.9, hp - 1, hi + 1.3, hp + 4.2, 0.3, 0.3, id.trim, { clip: id.sec, line: -1 });
      emblemAt = st.emblem === 'number' ? [2.1, n + 5] : [-2.4, n + 3.4];
      break;
    }
  }
  if (st.pattern) drawPattern(spritePen(c as GCtx, { x: 1.7, y: n + 0.4, g }), st.pattern, 'prim', patternCol(c as GCtx), 'acc');
  if (app.accessory === 'belt') {
    r.rect(-ws - 0.7, hp - 2.6, ws * 2 + 1.4, 1.7, id.leather, { g: c.G.neck, line: 0 });
    r.rect(1.2, hp - 2.8, 2, 2, id.gold, { g: c.G.neck, line: 0 });
    r.rect(-ws - 1.6, hp - 1.8, 2.4, 2.8, id.leather, { g: c.G.neck });
  }
  if ((c as GCtx).gk.gear.tier === 0 && !c.back) {
    // novice clothes are mended: a stitched patch at the hem and a frayed seam
    const m = r.mats[clothOf(c)]!, px = -hi + 0.6, py = hp - 0.6;
    r.dab(px, py, 1.25, 1.05, m.ramp[1], 0.65, { rot: 12 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.2; r.stroke(px + Math.cos(a) * 1.0, py + Math.sin(a) * 0.82, px + Math.cos(a) * 1.5, py + Math.sin(a) * 1.25, 0.1, 0.1, m.ramp[4], 0.8); }
  }
  const ov = drawGearChest(c as GCtx);
  if (ov && emblemAt) emblemAt = ov;
  if (emblemAt && !c.back && st.emblem !== 'none') drawEmblem(c, st.emblem, emblemAt[0], emblemAt[1]);
}

/** Chest emblem (original, generic symbols only). */
function drawEmblem(c: Ctx, kind: string, x: number, y: number) {
  const { r, kit } = c;
  const id = kit.id;
  const g = r.newGroup();
  const em = id.emblem;
  const disc = (rr: number) => r.ellipse(x, y, rr, rr, id.emblemBg, { g, line: 0 });
  switch (kind) {
    case 'circle':
      disc(1.9);
      arc(r, x, y, 1.35, 1.35, 0, 360, 0.2, 0.2, em, 2, g);
      r.ellipse(x, y, 0.55, 0.55, em, { g, line: -1 });
      break;
    case 'star': r.poly(starPts(x, y, 2.0, 0.85, 5), em, { g, line: 0 }); break;
    case 'bolt': r.poly([x + 0.6, y - 2.2, x - 1.2, y + 0.3, x - 0.1, y + 0.3, x - 0.7, y + 2.3, x + 1.3, y - 0.5, x + 0.2, y - 0.5, x + 0.9, y - 2.2], em, { g, line: 0 }); break;
    case 'leaf':
      r.poly([x - 1.6, y + 1.6, x - 1.0, y - 0.6, x + 0.6, y - 1.8, x + 1.8, y - 2.0, x + 1.4, y - 0.4, x + 0.2, y + 1.2], em, { g, line: 0 });
      r.capsule(x - 1.4, y + 1.4, x + 1.4, y - 1.6, 0.1, 0.08, em, { clip: em, line: -1, level: 1 });
      break;
    case 'flame':
      r.poly([x, y + 1.9, x - 1.5, y + 0.6, x - 1.0, y - 0.8, x - 0.4, y + 0.1, x - 0.2, y - 2.2, x + 0.6, y - 0.9, x + 1.0, y - 1.6, x + 1.5, y + 0.4, x + 1.0, y + 1.6], em, { g, line: 0 });
      break;
    case 'wave':
      disc(1.9);
      for (const dy of [-0.5, 0.7]) arc(r, x - 0.6, y + dy, 0.7, 0.5, 180, 360, 0.2, 0.2, em, 2, g), arc(r, x + 0.8, y + dy, 0.7, 0.5, 0, 180, 0.2, 0.2, em, 2, g);
      break;
    case 'number': drawDigit(c, (c.o.seed % 9) + 1, x - 1.2, y - 1.6); break;
    case 'sigil':
      disc(2.0);
      r.poly([x, y - 1.5, x + 1.35, y + 0.9, x - 1.35, y + 0.9], em, { g, line: -1, level: 2 });
      r.poly([x, y - 0.6, x + 0.6, y + 0.45, x - 0.6, y + 0.45], id.emblemBg, { g, line: -1 });
      r.ellipse(x, y + 0.1, 0.25, 0.25, em, { g, line: -1 });
      break;
    case 'crest':
      r.poly([x - 1.7, y - 1.8, x + 1.7, y - 1.8, x + 1.6, y + 0.4, x, y + 2.1, x - 1.6, y + 0.4], id.emblemBg, { g, line: 0 });
      r.poly([x - 1.1, y - 0.2, x, y - 1.2, x + 1.1, y - 0.2, x + 1.1, y + 0.6, x, y - 0.4, x - 1.1, y + 0.6], em, { g, line: -1 });
      break;
  }
}

/** Collar layer (style.collar), skipped where the outfit already has its own neckline. */
function drawCollar(c: Ctx) {
  if (c.st.cut && c.st.collar !== 'fur') return;
  const { r, S, kit, app, st } = c;
  if (c.back && st.collar !== 'fur' && st.collar !== 'mantle') return;
  const id = kit.id, n = S.neckY, g = c.G.neck, B = kit.body;
  const o = app.outfit;
  switch (st.collar) {
    case 'high': {
      const m = o === 'armor' ? id.metalT : clothOf(c);
      r.poly([-2.6, n - 2.2, 3.4, n - 1.6, 3.8, n + 1.2, -2.8, n + 1.4], m, { g: r.newGroup() });
      r.capsule(-2.5, n - 2.0, 3.4, n - 1.4, 0.22, 0.22, id.trim, { clip: m, line: -1 });
      break;
    }
    case 'v':
      if (o === 'gi' || o === 'jersey' || o === 'dress' || o === 'apron') break;
      r.poly([0.2, n + 0.1, 3.4, n + 0.1, 1.9, n + 3.4], id.skin, { g, line: 0 });
      r.capsule(0.2, n + 0.1, 1.9, n + 3.4, 0.25, 0.25, id.trim, { g, line: -1 });
      r.capsule(3.4, n + 0.1, 1.9, n + 3.4, 0.25, 0.25, id.trim, { g, line: -1 });
      break;
    case 'round':
      if (o === 'jersey' || o === 'apron' || o === 'jacket') break;
      arc(r, 1.6, n - 1.2, 3.4, 2.4, 20, 160, 0.35, 0.35, id.trim, 3, g);
      break;
    case 'fur': {
      // one fluffy mass (shared group: no seams between tufts)
      const fg = r.newGroup();
      for (let i = 0; i < 8; i++) {
        const x = -B.sh - 0.8 + i * ((B.sh * 2 + 2) / 7);
        r.ellipse(x, n + 1.2 + (i % 2) * 0.7, 1.9, 1.7, id.fur, { g: fg });
      }
      r.ellipse(0.4, n + 0.4, B.sh + 0.6, 2.0, id.fur, { g: fg });
      for (let i = 0; i < 5; i++) r.capsule(-B.sh + i * 2.4, n + 1.6, -B.sh + i * 2.4 + 0.5, n + 2.8, 0.14, 0.08, id.fur, { clip: id.fur, line: -1, level: 1 });
      break;
    }
    case 'mantle': {
      // short shoulder cape with a scalloped edge and a clasp
      const m = o === 'armor' ? id.prim : id.felt;
      const pts = [-2.6, n - 0.9, 3.6, n - 0.9, B.sh + 1.6, n + 2.0];
      for (let i = 0; i <= 6; i++) pts.push(B.sh + 1.7 - (i / 6) * (B.sh * 2 + 3.6), n + 4.2 + (i % 2 ? -0.7 : 0.3) - (i === 0 || i === 6 ? 1.2 : 0));
      pts.push(-B.sh - 1.9, n + 2.2);
      r.poly(pts, m, { g: r.newGroup() });
      r.capsule(-B.sh - 1.2, n + 3.4, B.sh + 1.2, n + 3.4, 0.25, 0.25, id.trim, { clip: m, line: -1 });
      r.capsule(-0.6, n - 0.6, -1.2, n + 3.2, 0.12, 0.08, m, { clip: m, line: -1, level: 1 });
      if (!c.back) r.ellipse(1.8, n + 1.4, 1.1, 1.1, id.gold, { g });
      break;
    }
  }
}

/** Front shoulder plate (armor) over the front arm. */
function drawPauldron(c: Ctx) {
  const { r, S, kit, app } = c;
  if (app.outfit !== 'armor') return;
  const id = kit.id;
  const [x, y] = S.sF;
  const g = r.newGroup();
  r.ellipse(x + 0.3, y + 0.2, 3.1, 2.4, id.metalT, { g });
  r.ellipse(x + 0.5, y + 1.6, 2.9, 1.3, id.metalT, { g: r.newGroup() });
  r.capsule(x - 2.4, y + 2.3, x + 3, y + 2.4, 0.22, 0.22, id.trim, { clip: id.metalT, line: -1 });
  r.px(x + 1, y - 0.6, id.metalT, 4, { g, r: 0.35 });
}

// seven-segment strokes (a b c d e f g) -> smooth rounded numerals
const SEG: Record<number, string> = { 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' };
function drawDigit(c: Ctx, d: number, x: number, y: number) {
  const segs = SEG[d] ?? SEG[7];
  const w = 2.4, h = 4.2, sl = 0.35;
  const P = (u: number, v: number): [number, number] => [x + u * w - v * sl + sl, y + v * h];
  const S2: Record<string, [number, number, number, number]> = {
    a: [0, 0, 1, 0], b: [1, 0, 1, 0.5], c: [1, 0.5, 1, 1], d: [0, 1, 1, 1], e: [0, 0.5, 0, 1], f: [0, 0, 0, 0.5], g: [0, 0.5, 1, 0.5],
  };
  for (const k of segs) {
    const [u0, v0, u1, v1] = S2[k];
    const [x0, y0] = P(u0, v0), [x1, y1] = P(u1, v1);
    c.r.capsule(x0, y0, x1, y1, 0.42, 0.42, c.kit.id.emblem, { g: c.G.torso, line: -1, level: 3 });
  }
}

// ============================================================== head
function drawHead(c: Ctx) {
  const { r, S, kit } = c;
  const B = kit.body, id = kit.id, g = c.G.head;
  const hx = S.hx, hy = S.hy;
  // chibi skull: a big round cranium + full cheeks rounding into a small soft chin (3/4 view, facing right)
  r.ellipse(hx, hy, B.headRx, B.headRy, id.skin, { g, bias: 0.04 });
  if (!c.back) {
    r.ellipse(hx + 2.5, hy + 3.0, 5.9, 4.9, id.skin, { g, line: -1, bias: 0.1 });
    r.ellipse(hx + 4.2, hy + 5.6, 3.0, 2.3, id.skin, { g, line: -1, bias: 0.12 });
    const pointy = c.st.bodyTint || c.st.stance === 'feral';
    if (pointy && c.app.headwear !== 'ears') r.poly([hx - 4.4, hy + 0.6, hx - 2.0, hy + 1.0, hx - 6.8, hy - 2.4], id.skin, { g, bias: -0.15 });
    else {
      r.ellipse(hx - 2.9, hy + 2.0, 1.6, 2.0, id.skin, { g, bias: -0.1 });
      r.ellipse(hx - 2.8, hy + 2.1, 0.7, 1.1, id.skin, { g, line: -1, level: 1 });
    }
    drawFace(c);
  }
}
function drawMask(c: Ctx) {
  if (c.app.accessory !== 'mask') return;
  const { r, S, kit } = c;
  const hx = S.hx, hy = S.hy;
  r.ellipse(hx + 1.5, hy + 3.4, 7.4, 3.6, kit.id.sec, {
    g: c.G.hat, keep: (lx, ly) => ly - hy > 2.0, line: 0,
  });
  r.capsule(hx - 3, hy + 3, hx + 7, hy + 3.4, 0.14, 0.14, kit.id.sec, { clip: kit.id.sec, line: -1, level: 1 });
  r.px(hx + 6.5, hy + 3.2, kit.id.sec, 3);
}

// ============================================================== accessories
/** A full cape: hangs in folds from the shoulders, streams and curls up with the wind; its cut and trim follow the rank. */
function drawCape(c: GCtx) {
  const { r, S, kit, pose, gk } = c;
  const id = kit.id, g = c.G.backAcc, gear = gk.gear, B = kit.body;
  const sw = pose.sway, lf = pose.lift, top = S.neckY + 0.5, len = Math.max(6, -1.6 - top) + (gear.tier >= 4 ? 1 : 0);
  const o = { wave: 0.09, N: 10 };
  const L = c.back ? flow(-B.sh + 0.2, top, len, 0.24 + sw * 0.02, sw * 0.5, lf, o) : flow(-B.sh + 0.4, top, len, 0.34, sw, lf, o);
  const R = c.back ? flow(B.sh - 0.2, top, len, -0.24, sw * 0.5, lf, o) : flow(B.sh - 1.4, top + 0.2, len - 0.6, 0.08, sw, lf, { ...o, give: 0.85 });
  const a = L[L.length - 1], b = R[R.length - 1], n = L.length - 1;
  const down: V2 = [(a[0] - L[n - 1][0] + b[0] - R[n - 1][0]) / 2, (a[1] - L[n - 1][1] + b[1] - R[n - 1][1]) / 2];
  const edge = gear.tier === 0 ? 'ragged' : gear.edge === 'straight' ? 'scallop' : gear.edge;
  const hem = hemPts(a[0], a[1], b[0], b[1], edge, gear.tier === 0 ? 0.6 : 0.9, 4, c.o.seed, down);
  if (!c.back && gear.tier >= 2) {
    // lining rolled out along the trailing edge
    const Lo = L.map(([x, y], i) => [x - (i / n) * 1.3, y + (i / n) * 0.3] as V2);
    panel(r, Lo, L.map(([x, y]) => [x + 0.9, y] as V2), gk.m.lining, { g, bias: -0.12 });
  }
  panel(r, L, R, id.prim, { g, bias: -0.05, folds: 2.4, amp: 0.95, phase: sw * 0.5, root: 0.18, hem });
  if (gear.tier >= 1) band(r, [a[0], a[1], ...hem], (gear.tier >= 4 ? 1.1 : gear.tier >= 2 ? 0.8 : 0.5) * (edge === 'ragged' || edge === 'zigzag' || edge === 'feather' ? 0.7 : 1), gear.tier >= 2 ? gk.m.trim : id.primDark, id.prim, [-down[0], -down[1]]);
  if (gear.tier >= 3) {
    // embroidered line above the hem; runes light up from A
    const k = n - 2;
    for (let i = 1; i <= 4; i++) {
      const t = i / 5, x = L[k][0] + (R[k][0] - L[k][0]) * t, y = L[k][1] + (R[k][1] - L[k][1]) * t;
      r.poly(starPts(x, y, 0.85, 0.3, 4, -90), gear.glow ? gk.m.rune : gk.m.trim, { clip: id.prim, line: -1 });
    }
  }
}

function drawBackAccessory(c: GCtx) {
  const { r, S, kit, app, pose } = c;
  const id = kit.id, g = c.G.backAcc;
  const n = S.neckY, hp = S.hipY;
  const sw = pose.sway, lf = pose.lift;
  switch (app.accessory) {
    case 'cape': {
      drawCape(c);
      break;
    }
    case 'wings': {
      const dark = c.o.flags.includes('elem:dark') || c.o.flags.includes('elem:void');
      const flap = Math.sin((pose.sway + pose.y) * 1.3) * 1.5 + pose.lift * 0.7;
      const m = dark ? id.ink : id.white;
      const bx = -2, by = n + 3;
      if (app.headwear === 'horns' || c.st.pattern === 'scales' || c.st.headVariant === 'mouse') {
        // leathery wings: a bony arm, webbed skin with a scalloped edge
        const skin = c.st.bodyTint ? id.skin : id.prim, web = id.sec;
        for (const [ox, oy, b] of [[0, 0, -0.2], [3, -1, 0]] as const) {
          const x0 = bx + ox, y0 = by + oy, ex = x0 - 7, ey = y0 - 11 - flap, T: V2[] = [[x0 - 17, y0 - 6 - flap], [x0 - 14.5, y0 + 1 - flap * 0.6], [x0 - 9, y0 + 6 - flap * 0.3]];
          const g2 = r.newGroup();
          r.poly([x0, y0, ex, ey, T[0][0], T[0][1], x0 - 13.6, y0 - 3.6 - flap * 0.7, T[1][0], T[1][1], x0 - 10, y0 + 1.6 - flap * 0.3, T[2][0], T[2][1], x0 - 4.5, y0 + 3.6, x0, y0 + 6], web, { g: g2, bias: b });
          for (const t of T) r.capsule(ex, ey, t[0], t[1], 0.8, 0.4, skin, { g: g2, bias: b });
          r.capsule(x0, y0 + 1, ex, ey, 1.5, 1, skin, { g: g2, bias: b });
          r.capsule(ex, ey, ex + 0.6, ey - 2.6, 0.9, 0.2, id.white, { g: g2 });
        }
        break;
      }
      for (const k of [0, 1]) {
        const ox = k ? 3 : 0, oy = k ? -1 : 0, b = k ? 0 : -0.15;
        const tipX = bx - 13 - ox * 0.3, tipY = by - 10 - flap + oy;
        r.poly([bx + ox, by + oy, tipX + 2, tipY - 1, tipX, tipY + 3, bx - 10, by + 4, bx - 6 + ox, by + 7], m, { g, bias: b });
        for (let i = 0; i < 4; i++) {
          const fx = bx - 4 - i * 2.6 + ox, fy = by + 2 - i * 2.2 - flap * 0.4 + oy;
          r.capsule(fx, fy, fx - 2.5, fy + 6 - i, 1.4, 0.6, m, { g, bias: b - 0.05 });
        }
      }
      break;
    }
    case 'tail': {
      const furM = c.st.bodyTint ? id.skin : id.hair;
      const bolt = c.o.flags.includes('elem:lightning') && !!c.st.bodyTint;
      const hv = c.st.headVariant;
      const fluffy = hv === 'fox' || hv === 'wolf' || (!bolt && rng(c.o.seed + 12)() < 0.4);
      const bx = -3, by = hp - 1;
      if (bolt) {
        // lightning-bolt creature tail: a flat zigzag blade widening toward the end, brown at the root
        const B: [number, number][] = [[0, 0.8], [-3.0, -1.6], [-1.6, -2.8], [-6.0, -6.4], [-4.2, -7.8], [-10.8, -13.4], [-12.4, -10.2], [-7.8, -5.6], [-9.4, -4.2], [-4.6, -0.6], [-5.8, 0.6], [-0.8, 1.8]];
        const pts: number[] = [];
        for (const [u, v] of B) { const k = Math.min(1, Math.hypot(u, v) / 14); pts.push(bx + u - sw * 1.1 * k, by + v - lf * 0.7 * k); }
        r.poly(pts, furM, { g, line: 0 });
        r.poly([bx, by + 0.8, bx - 3.0, by - 1.6, bx - 4.6 + 0.4, by - 0.6, bx - 0.8, by + 1.8], id.leather, { g: r.newGroup(), line: 0 });
        break;
      }
      // the tail leaves the body backward, sags, then curls up at the tip; the curl opens with speed
      const T: V2[] = [[bx, by]];
      const seg = 10, tl = fluffy ? 13 : 14;
      let x = bx, y = by;
      for (let i = 0; i < seg; i++) {
        const t = (i + 0.5) / seg, ang = 1.15 + 1.9 * t * t - Math.sin(t * 3.1) * 0.35 + (Math.tanh(sw * 0.3) * 0.5 + lf * 0.1) * (0.3 + t) - Math.max(0, sw) * 0.16 * t * t;
        x -= Math.sin(ang) * (tl / seg); y += Math.cos(ang) * (tl / seg);
        T.push([x, y]);
      }
      const wd = (t: number) => (fluffy ? 1.2 + 2.2 * Math.sin(Math.min(1, t * 1.05) * 2.5) : 1.05 - t * 0.35);
      if (!fluffy) r.ellipse(x, y, 1.4, 1.6, furM, { g });
      for (let i = 0; i < seg; i++) r.capsule(T[i][0], T[i][1], T[i + 1][0], T[i + 1][1], wd(i / seg), wd((i + 1) / seg), furM, { g });
      if (fluffy) {
        const tipM = hv === 'fox' ? id.white : id.light;
        for (let i = seg - 2; i < seg; i++) r.capsule(T[i][0], T[i][1], T[i + 1][0], T[i + 1][1], wd(i / seg) + 0.1, wd((i + 1) / seg) + 0.1, tipM, { clip: furM, line: -1 });
      }
      break;
    }
    case 'scarf': {
      const sx = -1.5, sy = n + 1.0;
      streamer(r, flow(sx, sy + 1.0, 10, 0.72, sw, lf, { wave: 0.2 }), 1.1, 1.5, id.acc, { g, bias: -0.12 });
      streamer(r, flow(sx, sy, 12, 1.02, sw, lf, { wave: 0.24 }), 1.25, 1.75, id.acc, { g: r.newGroup() });
      break;
    }
  }
}

function drawNeckAccessory(c: Ctx) {
  const { r, S, kit, app } = c;
  const id = kit.id;
  if (app.accessory === 'necklace' && !c.back) {
    const n = S.neckY;
    for (let i = -2; i <= 3; i++) r.px(i + 1, n + 1.5 + Math.abs(i - 0.5) * 0.4 + (i > -1 && i < 2 ? 0.8 : 0), id.gold, 3);
    r.ellipse(1.5, n + 3.6, 1.2, 1.4, id.glowE, { g: c.G.neck });
  }
}

function drawScarfFront(c: Ctx) {
  const { r, S, kit } = c;
  const n = S.neckY + 1.2, g = c.G.neck;
  r.poly([-3.4, n - 1.0, 1.0, n - 1.5, 4.4, n - 0.6, 4.6, n + 1.6, 1.0, n + 2.4, -3.2, n + 2.0], kit.id.acc, { g, cx: 0.6, hw: 4.6 });
  crease(r, -2.4, n + 0.5, 3.4, n + 0.9, kit.id.acc);
  crease(r, -1.0, n + 1.5, 3.9, n + 0.1, kit.id.acc, 0.7);
  r.ellipse(-2.2, n + 1.6, 1.4, 1.2, kit.id.acc, { g, bias: -0.05 });
}

// ============================================================== weapons
function drawWeapon(c: Ctx, layer: 'behind' | 'front') {
  if (layer === 'behind') return;
  if (c.pose.smear) drawSmear(c);
  drawGearWeapon(c as GCtx);
}

function drawSmear(c: Ctx) {
  const { r, S, pose, kit } = c;
  const [a0r, a1, R] = pose.smear!;
  const a0 = a1 > a0r ? Math.max(a0r, a1 - 120) : Math.min(a0r, a1 + 120);
  const piv: V2 = pose.smearAt === 'hip' ? [S.hipF[0], S.hipF[1]] : pose.slashB ? [S.sB[0], S.sB[1]] : [S.sF[0], S.sF[1]];
  const pts: number[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = rad(a0 + (a1 - a0) * t);
    pts.push(piv[0] + Math.sin(a) * R, piv[1] - Math.cos(a) * R);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps, a = rad(a0 + (a1 - a0) * t);
    const th = 0.8 + t * t * 5.5;
    pts.push(piv[0] + Math.sin(a) * (R - th), piv[1] - Math.cos(a) * (R - th));
  }
  // painted only where nothing is yet: the arc sweeps behind the body, never across the face
  r.poly(pts, kit.id.smear, { g: c.G.fx, line: -1, flat: true, level: 3, under: true });
}

function drawEffects(c: Ctx) {
  const { r, S, kit, app, pose } = c;
  const id = kit.id, g = c.G.fx;
  if (pose.punch) {
    const h = S.hF;
    // short speed streaks trailing the fist (kept off the face / chest of the compact chibi body)
    for (let i = 0; i < 3; i++) r.capsule(h[0] - 2.4 - (i % 2) * 0.6, h[1] - 1.4 + i * 1.4, h[0] - 5.6 - (i % 2) * 1.2, h[1] - 1.4 + i * 1.4, 0.32, 0.1, id.smear, { g, line: -1, level: 3 });
  }
  if (pose.cast && pose.cast > 0.05) {
    const h = S.hF;
    const rr = 0.8 + pose.cast * 2.2;
    r.ellipse(h[0] + 1, h[1] - 1, rr, rr, id.elemE, { g });
    // sparks swell out of the core instead of popping in
    const k = Math.min(1, (pose.cast - 0.35) * 2);
    if (k > 0.1) {
      const q = { r: 0.62 * k };
      r.px(h[0] - 2 * k, h[1] - 4 * k, id.elemE, 4, q); r.px(h[0] + 4 * k, h[1] - 3 * k, id.elemE, 3, q); r.px(h[0] + 1, h[1] + 3 * k, id.elemE, 3, q);
    }
  }
  if (pose.castB && pose.castB > 0.05) {
    const h = S.hB;
    const rr = 0.8 + pose.castB * 2.0;
    r.ellipse(h[0] + 0.5, h[1] - 1, rr, rr, id.elemE, { g });
    const k = Math.min(1, (pose.castB - 0.35) * 2);
    if (k > 0.1) { r.px(h[0] - 2.5 * k, h[1] - 3 * k, id.elemE, 4, { r: 0.62 * k }); r.px(h[0] + 2 * k, h[1] + 2 * k, id.elemE, 3, { r: 0.62 * k }); }
  }
  if (app.weapon === 'ball') {
    let b: V2 | undefined = pose.ball as V2 | undefined;
    if (!b && pose.view !== 'back' && pose.rot === undefined && S.hB[1] > S.neckY + 1) {
      // (a raised back arm would hold it over the big face: then it is simply not shown)
      // tucked under the back arm
      b = [S.hB[0] - 1 - c.r.T.ox + c.r.T.ox, S.hB[1] - 1];
    }
    if (b) drawBall(c, b[0], b[1], pose.ballSpin ?? 0);
  }
}

function drawBall(c: Ctx, x: number, y: number, spin: number) {
  if (drawWearBall(c as GCtx, x, y, spin)) return;
  const { r, kit } = c;
  const g = c.G.fx;
  r.ellipse(x, y, 3.3, 3.3, kit.id.white, { g, line: -1 });
  // classic patch ball: a central pentagon + partial neighbours, rotating with `spin`
  const W = kit.id.white, ink = kit.id.ink;
  const rot = (spin % 6) * 0.42;
  const pent = (cx: number, cy: number, rr: number, a0: number) => {
    const pts: number[] = [];
    for (let i = 0; i < 5; i++) { const a = a0 + (i / 5) * Math.PI * 2; pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    r.poly(pts, ink, { g, clip: W, line: -1, level: 1 });
  };
  const ox = Math.cos(rot) * 0.9, oy = Math.sin(rot) * 0.5;
  pent(x + ox * 0.6, y + oy * 0.6, 1.15, rot - Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * Math.PI * 2 - Math.PI / 2;
    pent(x + ox * 0.6 + Math.cos(a) * 2.9, y + oy * 0.6 + Math.sin(a) * 2.9, 0.95, a + Math.PI / 5);
  }
}
