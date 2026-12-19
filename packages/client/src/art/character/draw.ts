// ---------------------------------------------------------------------------
// Paper-doll renderer: draws ONE pose of a character into a Raster.
// Facing right; the client flips for facing left.
// Layer order (back -> front): back accessories, back hair, back arm, legs,
// torso/outfit, neck accessories, head, face, hair, headwear, mask,
// front arm, weapon, hand, effects.
// ---------------------------------------------------------------------------
import type { Appearance } from '@fate/shared';
import { Raster } from '../core/raster';
import { Kit } from './kit';
import { Pose } from './pose';
import { rng } from '../core/rng';

export const FRAME_W = 48;
export const FRAME_H = 64;
export const ANCHOR_X = 24;
export const ANCHOR_Y = 61;
/** Body scale inside the (unchanged) 48×64 frame: a bit larger reads better on screen. */
export const CHAR_SCALE = 1.1;

const rad = (d: number) => (d * Math.PI) / 180;

interface Skel {
  hipY: number; neckY: number; shY: number;
  hx: number; hy: number;
  sF: [number, number]; eF: [number, number]; hF: [number, number];
  sB: [number, number]; eB: [number, number]; hB: [number, number];
  hipF: [number, number]; kF: [number, number]; fF: [number, number];
  hipB: [number, number]; kB: [number, number]; fB: [number, number];
}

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
  const hipY = -B.leg + pose.y;
  const neckY = hipY - B.torso;
  const shY = neckY + 2;
  const back = pose.view === 'back';
  const sF: [number, number] = back ? [B.sh * 0.9, shY] : [B.sh * 0.5, shY];
  const sB: [number, number] = back ? [-B.sh * 0.9, shY] : [-B.sh * 0.72, shY];
  const aF = arm(sF, pose.aF[0], pose.aF[1], B.upper, B.fore);
  const aB = arm(sB, pose.aB[0], pose.aB[1], B.upper, B.fore);
  const hipF: [number, number] = [1.3, hipY];
  const hipB: [number, number] = [-1.7, hipY];
  const lF = leg(hipF, [pose.lF[0] + 1, pose.lF[1]], B.leg * 0.52, B.leg * 0.52);
  const lB = leg(hipB, [pose.lB[0] - 1, pose.lB[1]], B.leg * 0.52, B.leg * 0.52);
  return {
    hipY, neckY, shY, hx: 1 + pose.head[0], hy: neckY - 6.2 + pose.head[1],
    sF, eF: aF.el, hF: aF.h, sB, eB: aB.el, hB: aB.h,
    hipF, kF: lF.k, fF: lF.f, hipB, kB: lB.k, fB: lB.f,
  };
}

export interface DrawOpts { rank: string; flags: string[]; seed: number }

export function drawCharacter(r: Raster, kit: Kit, app: Appearance, pose: Pose, o: DrawOpts) {
  r.mats = kit.mats;
  r.setT({ ox: ANCHOR_X + pose.x, oy: ANCHOR_Y, sx: pose.sx * CHAR_SCALE, sy: pose.sy * CHAR_SCALE, shear: pose.lean * 0.42 });
  const S = skeleton(kit, pose);
  const back = pose.view === 'back';
  const G = {
    backAcc: r.newGroup(), hairBack: r.newGroup(), armB: r.newGroup(), legB: r.newGroup(), legF: r.newGroup(),
    torso: r.newGroup(), skirt: r.newGroup(), neck: r.newGroup(), head: r.newGroup(), hair: r.newGroup(),
    hat: r.newGroup(), armF: r.newGroup(), wpn: r.newGroup(), fx: r.newGroup(),
  };
  const ctx: Ctx = { r, kit, app, pose, S, G, o, back, rand: rng(o.seed) };

  // 1. things behind everything (seen from behind, the back accessory goes on top later)
  if (!back) drawBackAccessory(ctx);
  drawHairBack(ctx);
  if (!back) { drawWeapon(ctx, 'behind'); drawArm(ctx, 'B'); }
  else { drawArm(ctx, 'B'); drawArm(ctx, 'F'); }
  // 2. legs + body
  drawLeg(ctx, 'B');
  drawLeg(ctx, 'F');
  drawTorso(ctx);
  drawNeckAccessory(ctx);
  if (!back) r.shadeEllipse(S.hx + 0.5, S.neckY + 0.6, 4.2, 1.8, -0.3, [G.torso, G.neck]);
  // 3. head
  drawHead(ctx);
  drawHair(ctx);
  drawHeadwear(ctx);
  if (!back) drawMask(ctx);
  else drawBackAccessory(ctx);
  // 4. front
  if (!back) {
    drawArm(ctx, 'F');
    drawWeapon(ctx, 'front');
    drawHand(ctx, 'F');
  }
  if (app.accessory === 'scarf' && !back) drawScarfFront(ctx);
  drawEffects(ctx);
}

interface Ctx {
  r: Raster; kit: Kit; app: Appearance; pose: Pose; S: Skel; G: Record<string, number>; o: DrawOpts; back: boolean;
  rand: ReturnType<typeof rng>;
}

// ============================================================== limbs
type Side = 'F' | 'B';

function sleeveMats(c: Ctx): { up: number; lo: number; hand: number; cuff?: number; wide?: boolean } {
  const id = c.kit.id;
  switch (c.app.outfit) {
    case 'robe': return { up: id.prim, lo: id.prim, hand: id.skin, cuff: id.acc, wide: true };
    case 'armor': return { up: id.sec, lo: id.metalT, hand: id.metalT };
    case 'jacket': return { up: id.prim, lo: id.prim, hand: id.skin, cuff: id.sec };
    case 'gi': return { up: id.prim, lo: id.skin, hand: id.skin };
    case 'cloak': return { up: id.sec, lo: id.sec, hand: id.skin, cuff: id.leather };
    case 'vest': return { up: id.light, lo: id.skin, hand: id.skin };
    case 'dress': return { up: id.sec, lo: id.skin, hand: id.skin };
    case 'fur': return { up: id.skin, lo: id.skin, hand: id.leather, cuff: id.fur };
    case 'apron': return { up: id.prim, lo: id.prim, hand: id.skin, cuff: id.light };
    case 'jersey': return { up: id.prim, lo: id.skin, hand: id.skin };
  }
  return { up: id.prim, lo: id.prim, hand: id.skin };
}

function drawArm(c: Ctx, side: Side) {
  const { r, S, kit } = c;
  const g = side === 'F' ? c.G.armF : c.G.armB;
  const s = side === 'F' ? S.sF : S.sB;
  const e = side === 'F' ? S.eF : S.eB;
  const h = side === 'F' ? S.hF : S.hB;
  const m = sleeveMats(c);
  const L = kit.body.limb;
  const bias = side === 'B' ? -0.14 : 0.06;
  r.capsule(s[0], s[1], e[0], e[1], L + 0.25, L, m.up, { g, bias });
  r.capsule(e[0], e[1], h[0], h[1], L, m.wide ? L + 0.9 : L - 0.15, m.lo, { g, bias });
  if (m.cuff !== undefined) {
    const t = 0.78;
    const cx = e[0] + (h[0] - e[0]) * t, cy = e[1] + (h[1] - e[1]) * t;
    r.ellipse(cx, cy, (m.wide ? L + 1 : L) * 0.9, (m.wide ? L + 1 : L) * 0.9, m.cuff, { g, bias });
  }
  if (side === 'B' || c.back) drawHand(c, side);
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
    // hand wraps
    r.ellipse(h[0] + 0.3, h[1] + 0.2, rr, rr, kit.id.acc, { g, line: -1, clip: m.hand, keep: (lx) => lx < h[0] + 0.2 });
    r.px(h[0] + 1.2, h[1] - 0.6, m.hand, 3, { g });
  }
}

function drawLeg(c: Ctx, side: Side) {
  const { r, S, kit, app } = c;
  const g = side === 'F' ? c.G.legF : c.G.legB;
  const hip = side === 'F' ? S.hipF : S.hipB;
  const k = side === 'F' ? S.kF : S.kB;
  const f = side === 'F' ? S.fF : S.fB;
  const L = kit.body.limb;
  const id = kit.id;
  const bias = side === 'B' ? -0.16 : 0;
  let thigh = id.pants, shin = id.pants, shoe = id.leather, sock: number | null = null;
  let tw = L + 0.35, sw = L + 0.1;
  switch (app.outfit) {
    case 'gi': thigh = shin = id.prim; tw += 0.4; sw += 0.4; shoe = id.white; break;
    case 'armor': shin = id.metalT; shoe = id.metalT; break;
    case 'dress': thigh = shin = id.skin; tw -= 0.3; sw -= 0.4; shoe = id.acc; break;
    case 'jersey': thigh = id.skin; shin = id.prim; sock = id.prim; shoe = id.ink; tw -= 0.2; break;
    case 'vest': shoe = id.leather; break;
    case 'fur': shin = id.fur; shoe = id.leather; sw += 0.5; break;
    case 'robe': shoe = id.leather; break;
    case 'apron': shoe = id.ink; break;
  }
  r.capsule(hip[0], hip[1], k[0], k[1], tw, L, thigh, { g, bias });
  r.capsule(k[0], k[1], f[0], f[1] - 1, sw, L - 0.1, shin, { g, bias });
  if (sock !== null) r.capsule(k[0], k[1] + 0.5, k[0] + (f[0] - k[0]) * 0.4, k[1] + (f[1] - k[1]) * 0.4, sw + 0.2, sw + 0.2, id.white, { g, bias, line: -1 });
  // shoe: chunky, toe forward. Back view: heel only
  const toe = c.back ? 0 : 1.3;
  r.ellipse(f[0] + toe * 0.6, f[1] - 1.1, L + 1.0 + toe * 0.25, L * 0.75, shoe, { g, bias: bias + 0.05 });
  if (app.outfit === 'jersey' && !c.back) {
    r.px(f[0] - 1, f[1] - 0.2, id.white, 3, { g }); r.px(f[0] + 1, f[1] - 0.2, id.white, 3, { g });
  }
}

// ============================================================== torso / outfit
function drawTorso(c: Ctx) {
  const { r, S, kit, app, pose } = c;
  const B = kit.body, id = kit.id, g = c.G.torso;
  const n = S.neckY, hp = S.hipY;
  const sh = B.sh, ws = B.waist, hi = B.hip;
  const torsoPts = (pad = 0, bottom = hp + 1.5) => [
    -sh + 1 - pad, n + 0.3 - pad, sh - 1 + pad, n + 0.3 - pad, sh + 0.4 + pad, n + 2.6, ws + pad, hp - 3.2,
    hi + 0.4 + pad, bottom, -hi - 0.4 - pad, bottom, -ws - pad, hp - 3.2, -sh - 0.4 - pad, n + 2.6,
  ];
  // neck
  r.capsule(S.hx - 0.5, n - 2, 0.5, n + 1, 1.7, 1.9, id.skin, { g, bias: -0.25 });
  // hips / crotch
  r.poly([-hi - 0.3, hp - 1.5, hi + 0.3, hp - 1.5, hi + 0.6, hp + 2.2, -hi - 0.6, hp + 2.2], app.outfit === 'dress' ? id.prim : app.outfit === 'gi' ? id.prim : id.pants, { g });

  const sway = pose.sway, lift = pose.lift;
  const R = c.rand;
  switch (app.outfit) {
    case 'jacket': {
      r.poly(torsoPts(), id.prim, { g });
      // open front reveals the shirt
      r.poly([1.5, n + 1, 3.4, n + 1, 3.0, hp + 1.2, 1.2, hp + 1.2], id.light, { g: g, line: 1 });
      // collar
      r.poly([-sh + 1.5, n - 0.3, 1.5, n + 0.6, 1.2, n + 3.4, -1, n + 1.8], id.sec, { g: c.G.neck });
      r.poly([3.4, n + 0.6, sh - 0.5, n - 0.3, sh, n + 1.2, 3.5, n + 3.6], id.sec, { g: c.G.neck });
      // hem
      r.rect(-hi - 0.4, hp - 0.4, hi * 2 + 0.8, 1.6, id.primDark, { g, line: -1, clip: id.prim });
      // zipper/buttons
      r.px(3.2, n + 5, id.acc, 3); r.px(3.2, n + 7.5, id.acc, 3);
      break;
    }
    case 'robe': {
      r.poly(torsoPts(), id.prim, { g });
      // long robe skirt to the ankles, hem trails behind
      const hem = -1.2;
      r.poly([-hi - 0.6, hp - 1, hi + 0.6, hp - 1, hi + 3.2 - sway * 0.4, hem, -hi - 3.2 - sway, hem + 0.5 - lift * 0.3], id.prim, { g: c.G.skirt });
      // front panel + trim
      r.poly([1.2, n + 1, 3.2, n + 1, 4.0, hem, 1.6, hem], id.sec, { g: c.G.skirt, line: 1 });
      r.rect(-hi - 4, hem - 1.2, hi * 2 + 8, 1.4, id.acc, { g: c.G.skirt, clip: id.prim, line: -1 });
      r.rect(-hi - 4, hem - 1.2, hi * 2 + 8, 1.4, id.acc, { g: c.G.skirt, clip: id.sec, line: -1 });
      // sash
      r.rect(-ws - 1, hp - 3.6, ws * 2 + 2, 2, id.acc, { g, line: 0 });
      r.px(2, hp - 2.6, id.gold, 4);
      break;
    }
    case 'armor': {
      r.poly(torsoPts(0.4), id.metalT, { g });
      // breastplate ridge + belt
      r.line(2, n + 2, 2, hp - 3, id.metalT, 4);
      r.rect(-ws - 0.5, hp - 2.8, ws * 2 + 1, 1.8, id.leather, { g, line: 0 });
      r.px(1.5, hp - 2.2, id.gold, 4);
      // tassets
      r.poly([-hi - 1, hp - 1, hi + 1, hp - 1, hi + 1.8, hp + 3.2, -hi - 1.8, hp + 3.2], id.metalT, { g: c.G.skirt });
      r.line(0, hp, 0, hp + 3, id.metalT, 1);
      // pauldrons drawn with the front arm layer for overlap
      r.ellipse(-sh + 0.2, n + 2.2, 3.0, 2.4, id.metalT, { g: c.G.neck });
      // emblem
      r.px(3, n + 4, id.acc, 3); r.px(3, n + 5, id.acc, 2);
      break;
    }
    case 'gi': {
      r.poly(torsoPts(0.3), id.prim, { g });
      // crossing lapels
      r.line(-1.5, n + 0.5, 3.5, hp - 3.5, id.prim, 1);
      r.line(4.0, n + 0.8, 2.5, n + 4, id.prim, 1);
      r.poly([-0.5, n + 0.2, 3.5, n + 0.2, 1.5, n + 4], id.skin, { g, line: -1 });
      r.line(-0.6, n + 0.5, 1.4, n + 4.2, id.prim, 1);
      // belt with knot tails
      r.rect(-ws - 0.8, hp - 3.4, ws * 2 + 1.6, 1.9, id.acc, { g, line: 0 });
      r.capsule(2.5, hp - 2.4, 3.5 - sway * 0.4, hp + 1.8, 0.7, 0.6, id.acc, { g });
      r.capsule(3.2, hp - 2.4, 5.0 - sway * 0.3, hp + 1.2, 0.7, 0.6, id.acc, { g });
      break;
    }
    case 'cloak': {
      r.poly(torsoPts(), id.sec, { g });
      r.rect(-ws - 0.5, hp - 3, ws * 2 + 1, 1.5, id.leather, { g, line: 0 });
      // cloak: shoulders -> knees, open at front
      const bot = hp + 6.5;
      r.poly([-sh - 1, n + 0.5, 0.5, n, 0.6, bot - 1, -hi - 3 - sway, bot + 0.5 - lift * 0.4, -sh - 2.2 - sway * 0.6, n + 6], id.prim, { g: c.G.skirt });
      r.poly([3.2, n, sh + 1, n + 1.5, sh + 1.8, bot - 3, 3.6, bot - 2], id.prim, { g: c.G.skirt });
      // clasp
      r.ellipse(1.8, n + 1.5, 1.3, 1.3, id.gold, { g: c.G.neck });
      break;
    }
    case 'vest': {
      r.poly(torsoPts(), id.light, { g });
      r.poly([-sh - 0.3, n + 0.5, 1.2, n + 0.5, 1.4, hp + 1, -hi - 0.6, hp + 1], id.prim, { g, line: 0 });
      r.poly([3.4, n + 0.5, sh + 0.4, n + 0.8, hi + 0.6, hp + 1, 3.0, hp + 1], id.prim, { g, line: 0 });
      r.px(-1.5, n + 5, id.acc, 3);
      r.rect(-ws - 0.5, hp - 1.6, ws * 2 + 1, 1.5, id.leather, { g, line: 0 });
      break;
    }
    case 'dress': {
      r.poly(torsoPts(-0.2), id.prim, { g });
      // puffed skirt to the knees
      const hem = hp + 7;
      r.poly([-ws, hp - 2.2, ws, hp - 2.2, hi + 3.6 - sway * 0.3, hem, hi + 1, hem + 0.8, -hi - 1, hem + 0.8, -hi - 3.8 - sway, hem - lift * 0.4], id.prim, { g: c.G.skirt });
      r.rect(-hi - 5, hem - 1.1, hi * 2 + 10, 2, id.light, { g: c.G.skirt, clip: id.prim, line: -1 });
      // waist ribbon + neckline
      r.rect(-ws - 0.4, hp - 3.2, ws * 2 + 0.8, 1.4, id.acc, { g, line: 0 });
      r.ellipse(-ws - 0.8, hp - 2.6, 1.4, 1.2, id.acc, { g });
      r.poly([0, n + 0.2, 3.5, n + 0.2, 1.8, n + 2.2], id.skin, { g, line: -1 });
      break;
    }
    case 'fur': {
      r.poly(torsoPts(0.3), id.prim, { g });
      r.rect(-ws - 0.6, hp - 3, ws * 2 + 1.2, 1.8, id.leather, { g, line: 0 });
      r.px(1.5, hp - 2.3, id.bone, 3);
      // fur skirt with ragged hem
      const hem = hp + 4.5;
      const pts = [-hi - 0.8, hp - 1.2, hi + 0.8, hp - 1.2];
      for (let i = 0; i <= 6; i++) {
        const x = hi + 1.4 - (i / 6) * (hi * 2 + 2.8) - (i > 3 ? sway * 0.4 : 0);
        pts.push(x, hem + (i % 2 ? -1.6 : 0.4));
      }
      r.poly(pts, id.fur, { g: c.G.skirt });
      // fur mantle (fluffy collar)
      for (let i = 0; i < 6; i++) {
        const x = -sh - 0.5 + i * ((sh * 2 + 1.5) / 5);
        r.ellipse(x, n + 1.6 + (i % 2) * 0.6, 2.2, 2.0, id.fur, { g: c.G.neck });
      }
      break;
    }
    case 'apron': {
      r.poly(torsoPts(), id.prim, { g });
      // white apron with bib
      r.poly([-0.6, n + 2.5, 4.2, n + 2.5, 4.6, hp - 2, hi + 1.6, hp + 6, -hi + 0.2, hp + 6, -1.2, hp - 2], id.light, { g: c.G.skirt });
      r.rect(-ws - 0.6, hp - 2.8, ws * 2 + 1.2, 1.3, id.light, { g, line: 0 });
      r.line(-0.6, n + 2.5, -2.5, n + 0.2, id.light, 2);
      r.line(4.2, n + 2.5, 4.2, n + 0.4, id.light, 2);
      // pocket
      r.rect(0.6, hp + 1.5, 3, 1.6, id.light, { g: c.G.skirt, level: 1, line: -1 });
      // neckerchief
      r.poly([-0.2, n - 0.2, 4, n - 0.2, 2.2, n + 2.8], id.red, { g: c.G.neck });
      break;
    }
    case 'jersey': {
      r.poly(torsoPts(0.2), id.prim, { g });
      // side panels + collar + number
      r.poly([-sh - 0.2, n + 2, -sh + 1.4, n + 2, -ws + 1.2, hp + 1, -hi - 0.4, hp + 1], id.sec, { g, line: -1, clip: id.prim });
      r.poly([0, n - 0.2, 4.2, n - 0.2, 2.1, n + 2.2], id.sec, { g: c.G.neck });
      drawDigit(c, (c.o.seed % 9) + 1, 1, n + 3.5);
      // shorts
      r.poly([-hi - 0.8, hp - 1.3, hi + 0.8, hp - 1.3, hi + 1.4, hp + 4.4, 1.2, hp + 4.4, 0.6, hp + 2.4, -0.2, hp + 4.4, -hi - 1.4, hp + 4.4], id.sec, { g: c.G.skirt });
      break;
    }
  }
  // seed-driven tiny detail: a patch, a stitch, a pin
  if (app.accessory === 'belt') {
    r.rect(-ws - 0.7, hp - 2.6, ws * 2 + 1.4, 1.7, id.leather, { g: c.G.neck, line: 0 });
    r.rect(1.2, hp - 2.8, 2, 2, id.gold, { g: c.G.neck, line: 0 });
    r.rect(-ws - 1.6, hp - 1.8, 2.4, 2.8, id.leather, { g: c.G.neck });
  }
}

// seven-segment strokes (a b c d e f g) -> smooth rounded numerals
const SEG: Record<number, string> = { 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' };
function drawDigit(c: Ctx, d: number, x: number, y: number) {
  const segs = SEG[d] ?? SEG[7];
  const w = 2.4, h = 4.2, sl = 0.35; // slight italic slant
  const P = (u: number, v: number): [number, number] => [x + u * w - v * sl + sl, y + v * h];
  const S2: Record<string, [number, number, number, number]> = {
    a: [0, 0, 1, 0], b: [1, 0, 1, 0.5], c: [1, 0.5, 1, 1], d: [0, 1, 1, 1], e: [0, 0.5, 0, 1], f: [0, 0, 0, 0.5], g: [0, 0.5, 1, 0.5],
  };
  for (const k of segs) {
    const [u0, v0, u1, v1] = S2[k];
    const [x0, y0] = P(u0, v0), [x1, y1] = P(u1, v1);
    c.r.capsule(x0, y0, x1, y1, 0.42, 0.42, c.kit.id.white, { g: c.G.torso, line: -1, level: 3 });
  }
}

// ============================================================== head & face
function drawHead(c: Ctx) {
  const { r, S, kit } = c;
  const B = kit.body, id = kit.id, g = c.G.head;
  const hx = S.hx, hy = S.hy;
  // skull + cheek/jaw (slightly forward: 3/4 view)
  r.ellipse(hx, hy, B.headRx, B.headRy, id.skin, { g });
  if (!c.back) {
    r.ellipse(hx + 2.2, hy + 3.2, 5.6, 4.0, id.skin, { g, line: -1, bias: 0.05 });
    // ear
    r.ellipse(hx - 3.2, hy + 1.4, 1.7, 2.1, id.skin, { g, bias: -0.15 });
    r.px(hx - 3.2, hy + 1.4, id.skin, 1);
    drawFace(c);
  }
}

/** Capsule chain along an elliptical arc (angles in degrees, 0 = +x, 90 = down). */
function arc(r: Raster, cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w0: number, w1: number, m: number, level: number, g?: number) {
  const n = Math.max(3, Math.round(Math.abs(a1 - a0) / 18));
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const p0 = rad(a0 + (a1 - a0) * t0), p1 = rad(a0 + (a1 - a0) * t1);
    const wa = w0 + (w1 - w0) * t0, wb = w0 + (w1 - w0) * t1;
    r.capsule(cx + Math.cos(p0) * rx, cy + Math.sin(p0) * ry, cx + Math.cos(p1) * rx, cy + Math.sin(p1) * ry, wa, wb, m, { level, line: -1, g });
  }
}

/**
 * Hi-res anime face: big glossy eyes (white, layered gradient iris, pupil,
 * a big + a small catch light, lash-shadow band, a bold tapered upper lash
 * with an outer flick), soft brows, a small expressive mouth and blush.
 * Faces 3/4 right: the near eye is larger, the far eye slightly foreshortened.
 */
function drawFace(c: Ctx) {
  const { r, S, kit, app, pose } = c;
  const id = kit.id;
  const x = S.hx, y = S.hy;
  const es = app.eyeStyle % 6;
  const glowEyes = es === 5 || c.o.flags.includes('celestial') || c.o.rank === 'S';
  const iris = glowEyes ? id.irisGlow : id.iris;
  const angry = pose.eyes === 'focus' || pose.eyes === 'wince';
  const g = c.G.head;
  const L = { line: -1, g };

  // blush (soft, under the eyes) + three tiny hatch strokes on the near cheek
  const blush = kit.mats[id.blush]!.ramp[3];
  r.glazeEllipse(x - 0.5, y + 4.3, 2.1, 1.1, blush, 0.55, [g]);
  r.glazeEllipse(x + 6.9, y + 4.1, 1.2, 0.9, blush, 0.45, [g]);

  const eye = (cx: number, cy: number, near: boolean) => {
    const sc = near ? 1 : 0.84;
    const rx = 1.5 * sc;
    const ry = (es === 3 ? 2.45 : es === 4 ? 1.45 : es === 2 ? 1.95 : es === 1 ? 2.1 : 2.3) * (near ? 1 : 0.97);
    const inner = near ? 1 : -1; // direction of the nose-side corner
    const outer = -inner;
    switch (pose.eyes) {
      case 'closed': // happy closed lid (upward arc) with a tiny lash flick
        arc(r, cx, cy + 0.9, rx * 1.1, 1.0, 200, 340, 0.28, 0.3, id.ink, 0, g);
        r.capsule(cx + outer * rx * 1.02, cy + 0.6, cx + outer * (rx + 0.6), cy + 0.25, 0.24, 0.08, id.ink, { ...L, level: 0 });
        return;
      case 'dead':
        r.line(cx - 1, cy - 1, cx + 1, cy + 1, id.ink, 0, { w: 0.55, g });
        r.line(cx - 1, cy + 1, cx + 1, cy - 1, id.ink, 0, { w: 0.55, g });
        return;
      case 'wince': { // > <
        const d = near ? 1 : -1;
        r.capsule(cx - d * 1.0, cy - 1.0, cx + d * 0.8, cy + 0.05, 0.32, 0.26, id.ink, { ...L, level: 0 });
        r.capsule(cx + d * 0.8, cy + 0.05, cx - d * 1.0, cy + 1.0, 0.26, 0.32, id.ink, { ...L, level: 0 });
        return;
      }
    }
    const half = pose.eyes === 'half';
    const focus = pose.eyes === 'focus' || es === 4;
    // upper lid line: a gentle slope (down toward the nose when focused)
    const lidTop = half ? cy + 0.1 : focus ? cy - ry * 0.4 : es === 2 ? cy - ry * 0.78 : cy - ry * 0.92;
    const lidAt = (lx: number) => lidTop + (focus ? ((lx - cx) * inner) * 0.22 : 0);
    const keep = (lx: number, ly: number) => ly > lidAt(lx);
    // white of the eye (slightly squared toward the bottom)
    r.ellipse(cx, cy, rx, ry, id.eyeWhite, { ...L, level: 3.4, keep });
    // iris: big, a touch toward the facing side, dark top -> glowing bottom
    const ix = cx + 0.18 * sc, iy = cy + 0.15;
    const irx = rx * 0.84, iry = ry * 0.88;
    r.ellipse(ix, iy, irx, iry, iris, { ...L, level: 1, clip: id.eyeWhite });
    r.ellipse(ix, iy + iry * 0.22, irx * 0.88, iry * 0.72, iris, { ...L, level: 2, clip: iris });
    r.ellipse(ix, iy + iry * 0.52, irx * 0.66, iry * 0.4, iris, { ...L, level: 3, clip: iris });
    // pupil
    r.ellipse(ix + 0.04, iy - iry * 0.06, irx * 0.42, iry * 0.48, iris, { ...L, level: 0, clip: iris });
    // lash shadow across the top of the eye
    for (const cm of [id.eyeWhite, iris]) r.ellipse(cx, lidAt(cx) - ry * 0.2, rx * 1.3, ry * 0.5, cm, { ...L, level: cm === iris ? 0.4 : 1.6, clip: cm, keep });
    // catch lights: a big soft one upper-left, a small one lower-right
    if (!half) {
      r.ellipse(ix - irx * 0.36, iy - iry * 0.36, 0.52 * sc, 0.62 * sc, id.eyeWhite, { ...L, level: 4, keep });
      r.ellipse(ix + irx * 0.42, iy + iry * 0.46, 0.24 * sc, 0.24 * sc, id.eyeWhite, { ...L, level: 4, keep });
      if (es === 3) r.ellipse(ix + irx * 0.05, iy + iry * 0.06, 0.17, 0.17, id.eyeWhite, { ...L, level: 4 });
    }
    // upper lash: bold, tapered toward the nose, thick at the outer corner
    if (focus || half) {
      const xa = cx - rx * 1.08, xb = cx + rx * 1.08;
      const wa = inner < 0 ? 0.48 : 0.26, wb = inner < 0 ? 0.26 : 0.48;
      r.capsule(xa, lidAt(xa) + 0.05, xb, lidAt(xb) + 0.05, wa, wb, id.ink, { ...L, level: 0 });
    } else {
      const a0 = outer < 0 ? 188 : 200, a1 = outer < 0 ? 340 : 352;
      arc(r, cx, cy + 0.12, rx * 1.06, ry * 1.0, a0, a1, outer < 0 ? 0.5 : 0.24, outer < 0 ? 0.24 : 0.5, id.ink, 0, g);
    }
    // outer flick
    if (es !== 4) {
      const ox = cx + outer * rx * 1.0, oy = (focus || half) ? lidAt(ox) : es === 2 ? lidAt(ox) + 0.2 : cy - ry * 0.42;
      r.capsule(ox, oy + 0.05, ox + outer * 0.7, oy - (es === 1 ? 0.75 : 0.45), 0.32, 0.08, id.ink, { ...L, level: 0 });
    }
    // lower lash hint at the outer corner
    arc(r, cx, cy, rx * 0.98, ry * 0.98, outer > 0 ? 20 : 120, outer > 0 ? 60 : 160, 0.13, 0.1, id.ink, 0, g);
  };
  const ey = y + 1.55;
  eye(x + 0.5, ey, true);
  eye(x + 5.5, ey - 0.05, false);

  // brows (bangs may cover them)
  const by = (angry ? y - 1.15 : y - 1.75) - (es === 3 ? 0.25 : 0);
  const tilt = angry ? 0.6 : -0.2;
  r.capsule(x - 0.9, by - 0.15, x + 1.6, by + tilt, 0.24, 0.32, id.hair, { ...L, level: 0.6 });
  r.capsule(x + 4.6, by + tilt, x + 6.6, by - 0.1, 0.3, 0.2, id.hair, { ...L, level: 0.6 });

  // mouth
  const mx = x + 3.1, my = y + 5.25;
  switch (pose.mouth) {
    case 'open':
      r.ellipse(mx, my + 0.15, 0.85, 0.8, id.mouth, { ...L, level: 0, keep: (_lx, ly) => ly > my - 0.45 });
      r.ellipse(mx + 0.1, my + 0.62, 0.55, 0.3, id.tongue, { ...L, level: 2, clip: id.mouth });
      break;
    case 'grit':
      r.ellipse(mx, my, 1.15, 0.58, id.mouth, { ...L, level: 0 });
      r.ellipse(mx, my - 0.06, 0.92, 0.34, id.white, { ...L, level: 3.5, clip: id.mouth });
      r.line(mx - 1.4, my - 0.5, mx + 0.6, my - 0.5, id.mouth, 0, { w: 0.14, g });
      break;
    case 'smile':
      r.ellipse(mx, my - 0.05, 0.8, 0.55, id.mouth, { ...L, level: 0, keep: (_lx, ly) => ly > my - 0.15 });
      r.ellipse(mx + 0.05, my + 0.25, 0.45, 0.22, id.tongue, { ...L, level: 2, clip: id.mouth });
      break;
    default: // soft little smile
      arc(r, mx, my - 0.55, 0.62, 0.55, 30, 150, 0.14, 0.14, id.mouth, 0.3, g);
  }
  // nose hint
  r.capsule(x + 7.4, y + 2.75, x + 7.25, y + 3.15, 0.2, 0.14, id.skin, { ...L, level: 0.8 });
}

// ============================================================== hair
// Fringe edge (head-local y of the hair's lower boundary on the face) per style.
function fringe(style: number, lx: number, seed: number): number {
  const t = lx + (seed % 3);
  const zig = Math.abs(((t % 3) + 3) % 3 - 1.5) / 1.5; // 0..1 sawtooth
  switch (style) {
    case 1: return -2.2 + zig * 2.6;        // spiky bangs
    case 2: return -2.4 + zig * 0.8 - (lx > 4 ? 0.5 : 0);
    case 4: return -1.6;                     // straight bob fringe
    case 5: return -2.6 + zig * 2.0;
    case 6: return -6;                       // mohawk: shaved front
    case 8: return -4.6;                     // buzz
    case 9: return -2.4 + zig * 1.2;
    case 10: return -3.4 + Math.max(0, (lx + 2) * 0.55); // side-swept over one eye
    case 11: return -3.6 + zig * 0.6;
    default: return -2.6 + zig * 1.4;
  }
}

const LOCK_BASE = -3.4;
type Lock = [number, number, number, number]; // tip x, tip y (head-local), root half-width, bend

/** Fringe locks per hair style (null = the style keeps its sculpted edge). */
function bangLocks(st: number, seed: number): Lock[] | null {
  const R = rng(seed + 31);
  const j = (k: number) => (R() - 0.5) * k;
  let L: Lock[];
  switch (st) {
    case 6: case 8: case 9: return null;
    case 1: L = [[-1.9, -0.9, 1.7, 0.9], [0.5, 0.3, 1.8, 0.8], [2.9, -1.2, 1.7, 0.7], [5.0, 0.1, 1.8, 0.8], [7.1, -1.4, 1.6, 0.6], [8.6, -3.3, 1.3, 0.4]]; break;
    case 2: L = [[-1.9, -0.4, 1.5, -0.5], [0.2, -1.0, 1.6, -0.6], [2.2, -2.2, 1.4, -0.4], [4.2, -2.0, 1.4, 0.5], [6.1, -1.0, 1.6, 0.7], [7.9, -0.3, 1.5, 0.6], [8.9, -2.0, 1.1, 0.4]]; break;
    case 4: L = [[-1.9, -1.2, 1.4, 0.2], [0.1, -1.0, 1.5, 0.2], [2.1, -1.2, 1.5, 0.2], [4.1, -1.0, 1.5, 0.2], [6.1, -1.1, 1.5, 0.2], [7.9, -1.5, 1.4, 0.2], [9.0, -2.6, 1.0, 0.2]]; break;
    case 5: L = [[-2.0, -0.8, 1.7, 1.1], [0.4, -0.2, 1.7, -0.6], [2.7, -1.4, 1.8, 1.0], [4.8, -0.4, 1.7, -0.8], [7.0, -1.2, 1.6, 0.9], [8.6, -3.0, 1.3, 0.6]]; break;
    case 10: L = [[-1.7, -2.6, 1.5, 0.9], [0.7, -1.6, 1.8, 1.0], [3.1, -0.4, 1.9, 1.1], [5.5, 0.7, 1.9, 1.0], [7.6, 0.9, 1.6, 0.8], [8.9, -1.0, 1.2, 0.5]]; break;
    default: L = [[-1.8, -1.3, 1.6, 0.6], [0.5, -0.8, 1.7, 0.7], [2.8, -1.6, 1.6, 0.6], [4.9, -0.8, 1.7, 0.7], [6.9, -1.7, 1.6, 0.5], [8.5, -3.1, 1.2, 0.4]];
  }
  return L.map(([x, y, w, b]) => [x + j(0.3), y + j(0.5), w, b] as Lock);
}

/** A tapered, gently curved lock of hair (root -> pointed tip). */
function hairLock(r: Raster, x0: number, y0: number, x1: number, y1: number, w: number, bend: number, m: number, g: number, keep?: (lx: number, ly: number) => boolean) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const cx = (x0 + x1) / 2 + nx * bend, cy = (y0 + y1) / 2 + ny * bend;
  const N = 9;
  const left: number[] = [], right: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const hw = w * Math.pow(u, 0.85) * (t < 0.15 ? 0.85 + t : 1);
    left.push(px - (ty / tl) * hw, py + (tx / tl) * hw);
    right.unshift(px + (ty / tl) * hw, py - (tx / tl) * hw);
  }
  // right is built reversed as pairs; fix pair order
  const R2: number[] = [];
  for (let i = 0; i < right.length; i += 2) R2.push(right[i], right[i + 1]);
  r.poly([...left, ...R2], m, { g, line: 0, keep });
}

/** A flat-ended cloth strip along a quadratic curve (scarf tails, ribbons, sashes). */
function ribbon(r: Raster, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number, m: number, g: number, bias = 0) {
  const N = 10;
  const L: number[] = [], Rt: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const hw = w0 + (w1 - w0) * t;
    L.push(px - (ty / tl) * hw, py + (tx / tl) * hw);
    Rt.push(px + (ty / tl) * hw, py - (tx / tl) * hw);
  }
  const back: number[] = [];
  for (let i = Rt.length - 2; i >= 0; i -= 2) back.push(Rt[i], Rt[i + 1]);
  r.poly([...L, ...back], m, { g, bias });
}

function drawHairBack(c: Ctx) {
  const { r, S, kit, app, pose } = c;
  const id = kit.id, g = c.G.hairBack;
  const hx = S.hx, hy = S.hy;
  const sw = pose.sway, lf = pose.lift;
  const st = app.hairStyle % 12;
  if (st === 2) {
    // long hair falling down the back
    r.poly([hx - 7.5, hy - 2, hx + 1, hy - 3, hx + 0.5, hy + 8, hx - 1.5 - sw * 0.6, hy + 17 - lf, hx - 6.5 - sw, hy + 16 - lf * 1.1, hx - 8.8 - sw * 0.4, hy + 6],
      id.hair, { g, bias: -0.08 });
  }
  if (st === 4 || st === 9) {
    r.ellipse(hx - 1.5, hy + 1.5, st === 9 ? 10 : 8.6, st === 9 ? 9.2 : 7.6, id.hair, { g, bias: -0.1 });
  }
  if (st === 3) {
    // ponytail: tie point + two-segment tail with overlap
    const tx = hx - 7, ty = hy - 3.5;
    const mx = tx - 3 - sw * 0.6, my = ty + 4 - lf * 0.5;
    const ex = mx - 1.5 - sw * 1.0, ey = my + 6 - lf;
    r.capsule(tx, ty, mx, my, 2.4, 2.1, id.hair, { g });
    r.capsule(mx, my, ex, ey, 2.1, 0.8, id.hair, { g });
  }
  if (st === 7) {
    // twin tails
    for (const k of [0, 1]) {
      const tx = hx - 5 + k * 6, ty = hy - 5;
      const ex = tx - 4 - sw * 1.2 - k * 1.5, ey = ty + 13 - lf;
      r.capsule(tx, ty, (tx + ex) / 2 - 1, (ty + ey) / 2, 2.4, 2.2, id.hair, { g, bias: -0.1 });
      r.capsule((tx + ex) / 2 - 1, (ty + ey) / 2, ex, ey, 2.2, 0.8, id.hair, { g, bias: -0.1 });
    }
  }
  if (st === 11) r.ellipse(hx - 4.5, hy - 7, 3.6, 3.2, id.hair, { g });
  if (st === 10 && !c.back) r.poly([hx - 8, hy - 1, hx - 3, hy - 1, hx - 4, hy + 7, hx - 8 - sw * 0.4, hy + 6], id.hair, { g, bias: -0.1 });
}

function drawHair(c: Ctx) {
  const { r, S, kit, app, pose } = c;
  const id = kit.id, g = c.G.hair;
  const hx = S.hx, hy = S.hy;
  const st = app.hairStyle % 12;
  const seed = c.o.seed;
  const back = c.back;
  if (app.headwear === 'hood' || app.headwear === 'helmet') return; // fully covered
  const rx = kit.body.headRx + 0.8, ry = kit.body.headRy + 0.4;
  const backEdge = st === 8 ? -4 : st === 6 ? -3.5 : -3;
  const lowBack = st === 2 || st === 4 || st === 10 ? 6 : st === 8 || st === 6 ? 0.5 : 3.2;
  const locks = !back ? bangLocks(st, seed) : null;

  if (st === 9) {
    // curly: cloud of puffs
    const R = rng(seed + 9);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 1.35 + Math.PI * 0.8;
      const px = hx - 1 + Math.cos(a) * 7.4, py = hy - 1.8 + Math.sin(a) * 6.6;
      r.ellipse(px, py, 2.8 + R() * 0.7, 2.6 + R() * 0.5, id.hair, { g, keep: (lx, ly) => back || !(lx - hx > -2.5 && ly - hy > -3) });
    }
  }
  // cap (keeps the face window open)
  r.ellipse(hx - 0.6, hy - 1.2 - (st === 8 ? 0.8 : 0), rx * (st === 8 ? 0.98 : 1), ry * (st === 8 ? 0.95 : 1), id.hair, {
    g,
    keep: (lx, ly) => {
      const X = lx - hx, Y = ly - hy;
      if (back) return Y < 3 + (st === 2 || st === 4 ? 5 : 0);
      // side hair flows into the fringe over ~2 units instead of a hard step
      const t = Math.max(0, Math.min(1, (X - backEdge + 1.2) / 2.4));
      const e = t * t * (3 - 2 * t);
      const edge = locks ? LOCK_BASE : fringe(st, X, seed);
      return Y < lowBack + (edge - lowBack) * e;
    },
  });
  if (back) { shine(c, hx - 1, hy - 3.5); return; }
  // sideburn/front lock in front of the ear
  if (st !== 6 && st !== 8) {
    const long = st === 4 || st === 2 || st === 10;
    hairLock(r, hx - 3.4, hy - 4.5, hx - 2.3 + pose.sway * -0.1, hy + (long ? 5.6 : 2.4), 1.45, -0.35, id.hair, g);
  }
  // fringe: separate tapered locks, each its own contour group (strand lines)
  if (locks) {
    const lsw = pose.sway * 0.12, llf = pose.lift * 0.25;
    const sweep = st === 10 ? 3.2 : st === 2 ? 0 : 0.4;
    for (const [tx, ty, w, bend] of locks) {
      // only the part below the cap's edge is painted: the crown keeps one smooth shading
      hairLock(r, hx + tx - 1.8 - sweep, hy - 7.2, hx + tx - lsw, hy + ty - llf, w, bend, id.hair, g, (_lx, ly) => ly > hy + LOCK_BASE - 0.7);
    }
    // strand separations: thin shadow-toned grooves between the locks
    for (let i = 0; i < locks.length - 1; i++) {
      const [ax, ay] = locks[i], [bx, by] = locks[i + 1];
      const gx = hx + (ax + bx) / 2 - lsw, gy = hy + Math.min(ay, by) - llf - 0.4;
      r.capsule(gx - 0.6 - sweep * 0.3, gy - 1.6, gx - 0.05, gy, 0.1, 0.24, id.hair, { clip: id.hair, line: -1, level: 1.2 });
    }
  }
  // style flourishes
  switch (st) {
    case 1: { // spiky: crown spikes sweeping back
      const sw = pose.sway * 0.4, lf = pose.lift * 0.5;
      const spikes: [number, number, number, number][] = [
        [-6, -4, -11 - sw, -3 - lf], [-4, -6, -9.5 - sw, -10 - lf], [-1, -7, -4.5 - sw, -12.5 - lf], [2, -7, 1.5 - sw * 0.6, -12 - lf], [5, -5, 7.5, -9.5 - lf * 0.5],
      ];
      for (const [x0, y0, x1, y1] of spikes) {
        r.poly([hx + x0 - 2.2, hy + y0 + 1.6, hx + x0 + 2.2, hy + y0 - 0.2, hx + x1, hy + y1], id.hair, { g, line: -1 });
      }
      // front spike falling between the eyes
      r.poly([hx + 1, hy - 3.6, hx + 4.2, hy - 3.4, hx + 2.8, hy + 0.6], id.hair, { g, line: -1 });
      break;
    }
    case 5: { // messy tufts
      const R = rng(seed + 5);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.05 + R() * 0.9);
        const bx = hx - 0.6 + Math.cos(a) * 7, by = hy - 1.4 + Math.sin(a) * 6.5;
        r.capsule(bx, by, bx + Math.cos(a) * 3.2 - pose.sway * 0.3, by + Math.sin(a) * 3.2 - pose.lift * 0.3, 1.4, 0.5, id.hair, { g, line: -1 });
      }
      break;
    }
    case 6: { // mohawk crest
      for (let i = 0; i < 5; i++) {
        const x = hx + 4 - i * 2.8, y = hy - 7.5 + Math.abs(i - 1.5) * 0.4;
        r.poly([x - 1.8, y + 2, x + 1.2, y + 2, x - 1.2 - pose.sway * 0.3, y - 4.5 - (i === 1 || i === 2 ? 1.5 : 0) - pose.lift * 0.4], id.hair, { g, line: -1 });
      }
      break;
    }
    case 0: // short: little cowlick
      r.capsule(hx - 2, hy - 8, hx - 4 - pose.sway * 0.3, hy - 10.5 - pose.lift * 0.3, 1.1, 0.4, id.hair, { g, line: -1 });
      break;
    case 3: case 11:
      r.ellipse(hx - 7, hy - 3.5, 1.4, 1.4, id.acc, { g }); // hair tie
      break;
    case 7:
      r.ellipse(hx - 5, hy - 6, 1.4, 1.3, id.acc, { g }); r.ellipse(hx + 1, hy - 7, 1.4, 1.3, id.acc, { g });
      break;
  }
  shine(c, hx - 1.2, hy - 4.6);
  // elemental touch: fire hair embers / lightning streak for high ranks
  const elem = c.o.flags;
  if ((c.o.rank === 'S' || c.o.rank === 'A') && elem.includes('elem:fire')) {
    r.px(hx - 5, hy - 7, id.elemE, 4); r.px(hx - 2, hy - 9, id.elemE, 3);
  }
}

/** Anime-style glossy "angel ring" on hair (only over hair texels). */
function shine(c: Ctx, cx: number, cy: number) {
  const { r, kit } = c;
  const hair = kit.id.hair;
  const pts: [number, number][] = [];
  for (let i = -3.4; i <= 3.41; i += 0.85) pts.push([cx + i, cy + i * i * 0.13 - 0.5]);
  for (let k = 0; k < pts.length - 1; k++) {
    const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
    const mid = 1 - Math.abs((k + 0.5) / (pts.length - 1) - 0.42) * 2;
    r.capsule(x0, y0, x1, y1, 0.32 + mid * 0.38, 0.32 + mid * 0.38, hair, { clip: hair, line: -1, level: 3 });
  }
  r.capsule(cx - 1.2, cy - 0.45, cx + 0.6, cy - 0.35, 0.3, 0.3, hair, { clip: hair, line: -1, level: 4 });
}

// ============================================================== headwear
function drawHeadwear(c: Ctx) {
  const { r, S, kit, app, pose } = c;
  const id = kit.id, g = c.G.hat;
  const hx = S.hx, hy = S.hy;
  const B = kit.body;
  const sw = pose.sway, lf = pose.lift;
  switch (app.headwear) {
    case 'hood': {
      r.ellipse(hx - 0.8, hy - 0.8, B.headRx + 1.6, B.headRy + 1.4, id.prim, {
        g, keep: (lx, ly) => c.back || ((lx - hx - 4.2) / 6.8) ** 2 + ((ly - hy - 2.4) / 6.4) ** 2 > 1,
      });
      r.poly([hx - 8, hy - 3, hx - 5, hy - 6, hx - 11 - sw * 0.8, hy + 1 - lf * 0.5], id.prim, { g });
      if (!c.back) {
        // inner shadow of the hood opening
        arc(r, hx + 4.2, hy + 2.4, 7.0, 6.6, 150, 285, 0.45, 0.2, id.prim, 1, g);
        // fringe peeking out
        const hg = c.G.hair;
        for (const [tx, ty] of [[-0.4, -1.2], [2.4, -0.7], [5.0, -1.1], [7.3, -2.0]] as const) {
          hairLock(r, hx + tx - 1.6, hy - 5.6, hx + tx, hy + ty, 2.0, 0.6, id.hair, hg);
        }
      }
      break;
    }
    case 'hat': {
      const R = rng(c.o.seed + 77);
      const kind = R.int(0, 2);
      if (kind === 0) {
        // pointed wizard hat with a bent tip
        r.poly([hx - 6, hy - 6, hx + 5.5, hy - 6, hx - 1 - sw * 0.5, hy - 15, hx - 6 - sw, hy - 17 - lf * 0.4, hx - 3.5, hy - 13], id.prim, { g });
        r.ellipse(hx, hy - 5.2, 11, 2.2, id.prim, { g, bias: -0.05 });
        r.rect(hx - 5.6, hy - 7.6, 11, 1.6, id.acc, { g, clip: id.prim, line: -1 });
        r.px(hx + 2, hy - 7, id.gold, 4);
      } else if (kind === 1) {
        // tall top hat
        r.rect(hx - 5, hy - 15, 9.5, 9.5, id.prim, { g });
        r.ellipse(hx - 0.2, hy - 5.6, 9.5, 1.8, id.prim, { g });
        r.rect(hx - 5, hy - 8.5, 9.5, 1.8, id.acc, { g, clip: id.prim, line: -1 });
      } else {
        // beret with a feather
        r.ellipse(hx - 1.5, hy - 6.5, 8.6, 3.6, id.prim, { g });
        r.capsule(hx - 6, hy - 6, hx - 10 - sw, hy - 12 - lf * 0.5, 1.2, 0.4, id.acc, { g });
      }
      break;
    }
    case 'strawhat': {
      r.ellipse(hx - 0.5, hy - 7.6, 6.6, 4.4, id.straw, { g });
      r.ellipse(hx - 0.3, hy - 4.8, 12.2, 2.5, id.straw, { g, bias: -0.04 });
      r.rect(hx - 6.6, hy - 7.2, 13, 1.7, id.red, { g, clip: id.straw, line: -1 });
      // weave texture
      for (let i = -10; i <= 10; i += 3) r.px(hx + i, hy - 4.4, id.straw, 1, { g });
      for (let i = -4; i <= 4; i += 3) r.px(hx + i, hy - 10, id.straw, 2, { g });
      break;
    }
    case 'crown': {
      const base = hy - 7;
      r.rect(hx - 5.5, base, 11, 2.4, id.gold, { g });
      for (let i = 0; i < 5; i++) {
        const x = hx - 5 + i * 2.5;
        r.poly([x - 1.2, base + 0.5, x + 1.2, base + 0.5, x, base - (i % 2 === 0 ? 3.8 : 2.4)], id.gold, { g, line: -1 });
      }
      r.px(hx, base + 1, id.red, 3); r.px(hx - 3, base + 1, id.acc, 3); r.px(hx + 3, base + 1, id.acc, 3);
      r.px(hx - 5, base - 3.6, id.glowE, 4); r.px(hx, base - 3.6, id.glowE, 4); r.px(hx + 5, base - 3.6, id.glowE, 4);
      break;
    }
    case 'horns': {
      const R = rng(c.o.seed + 3);
      const curl = R() < 0.5;
      for (const k of [-1, 1]) {
        const bx = hx + (k < 0 ? -4.5 : 3.5), by = hy - 5.5;
        const mx = bx + (k < 0 ? -3 : 2), my = by - 5;
        const ex = curl ? mx - 4 : mx + (k < 0 ? -1.5 : 0.5), ey = curl ? my + 1 : my - 5;
        r.capsule(bx, by, mx, my, 2.1, 1.5, id.bone, { g, bias: k < 0 ? -0.15 : 0 });
        r.capsule(mx, my, ex, ey, 1.5, 0.4, id.bone, { g, bias: k < 0 ? -0.15 : 0 });
      }
      break;
    }
    case 'ears': {
      const round = (c.o.seed >> 3) % 3 === 0;
      const up = app.hairStyle % 12 === 9 ? 3 : app.hairStyle % 12 === 1 ? 2 : 0.5;
      for (const k of [0, 1]) {
        const bx = hx - 5 + k * 7, by = hy - 7.2 - up;
        if (round) {
          r.ellipse(bx, by - 1, 2.6, 2.4, id.hair, { g, bias: k ? 0 : -0.15 });
          r.ellipse(bx + 0.3, by - 0.8, 1.2, 1.1, id.blush, { g, line: -1 });
        } else {
          r.poly([bx - 2.4, by + 1, bx + 2.2, by + 0.6, bx - 0.6 - pose.sway * 0.2, by - 5.8 - lf * 0.3], id.hair, { g, bias: k ? 0 : -0.15 });
          r.poly([bx - 1.1, by + 0.4, bx + 0.9, by + 0.2, bx - 0.4, by - 3.4], id.blush, { g, line: -1 });
        }
      }
      break;
    }
    case 'headband': {
      // a band that wraps the head (curves with it), sits high on the forehead
      const y = hy - 5.0;
      const bandY = (X: number) => y + 0.5 * Math.cos(((X + 0.4) / 9) * Math.PI * 0.5) * -1 + (X > 0 ? X * 0.06 : 0);
      if (c.back) { r.rect(hx - 8.8, y, 17.6, 1.7, id.sec, { g, clipAny: true }); }
      else {
        const top: number[] = [], bot: number[] = [];
        for (let i = 0; i <= 8; i++) {
          const X = -8.9 + (i / 8) * 17.9;
          top.push(hx + X, bandY(X) - 0.1);
          bot.unshift(hx + X, bandY(X) + 1.7);
        }
        const B2: number[] = [];
        for (let i = 0; i < bot.length; i += 2) B2.push(bot[i], bot[i + 1]);
        r.poly([...top, ...B2], id.sec, { g });
        // metal plate with a seed-made engraving (never an existing symbol)
        const px0 = hx + 1.2, py0 = bandY(3.8) - 0.55;
        r.poly([px0, py0 + 0.2, px0 + 5.4, py0, px0 + 5.4, py0 + 2.7, px0, py0 + 2.9], id.metal, { g });
        const R = rng(c.o.seed + 101);
        const k = R.int(0, 2);
        const ex = px0 + 2.7, ey = py0 + 1.4;
        if (k === 0) arc(r, ex, ey, 1.0, 0.75, 200, 520, 0.14, 0.14, id.metal, 0, g);
        else if (k === 1) { r.line(ex - 1.4, ey + 0.3, ex - 0.5, ey - 0.6, id.metal, 0, { w: 0.25, g }); r.line(ex - 0.5, ey - 0.6, ex + 0.4, ey + 0.3, id.metal, 0, { w: 0.25, g }); r.line(ex + 0.4, ey + 0.3, ex + 1.3, ey - 0.6, id.metal, 0, { w: 0.25, g }); }
        else { r.ellipse(ex - 0.8, ey, 0.4, 0.4, id.metal, { g, level: 0, line: -1 }); r.ellipse(ex + 0.8, ey, 0.4, 0.4, id.metal, { g, level: 0, line: -1 }); }
      }
      // knot + trailing ribbon tails
      const kx = hx - 8.4, ky = bandY(-8.4) + 0.9;
      ribbon(r, kx, ky, kx - 2.6 - sw * 0.8, ky + 0.6 - lf * 0.4, kx - 5.2 - sw * 1.4, ky + 2.4 - lf * 0.6, 0.85, 0.7, id.sec, g);
      ribbon(r, kx, ky + 0.3, kx - 1.8 - sw * 0.6, ky + 2.4 - lf * 0.5, kx - 3.4 - sw, ky + 5.2 - lf * 0.7, 0.8, 0.62, id.sec, g, -0.12);
      r.ellipse(kx + 0.2, ky, 1.0, 0.9, id.sec, { g });
      break;
    }
    case 'helmet': {
      r.ellipse(hx - 0.4, hy - 1.5, B.headRx + 1.2, B.headRy + 0.8, id.metalT, {
        g, keep: (lx, ly) => c.back || ((lx - hx - 4.0) / 6.3) ** 2 + ((ly - hy - 2.2) / 5.4) ** 2 > 1,
      });
      // brow ridge following the face opening + a crest line over the dome
      if (!c.back) arc(r, hx + 4.0, hy + 2.2, 6.5, 5.6, 195, 300, 0.55, 0.4, id.metalT, 3, g);
      arc(r, hx - 0.4, hy - 1.5, B.headRx + 0.4, B.headRy, 215, 280, 0.35, 0.35, id.metalT, 1, g);
      // plume
      r.capsule(hx - 1, hy - 9, hx - 7 - sw, hy - 11 - lf * 0.5, 1.8, 1.1, id.red, { g });
      r.capsule(hx - 7 - sw, hy - 11 - lf * 0.5, hx - 10 - sw * 1.4, hy - 7 - lf * 0.4, 1.1, 0.5, id.red, { g });
      break;
    }
    case 'halo': {
      const bob = Math.round(pose.lift * 0.3 + (pose.y > 0 ? 0 : 0));
      const y = hy - 12.5 - bob;
      // smooth glowing ring: back half dimmer, front half bright
      arc(r, hx - 0.5, y, 6.5, 1.7, 180, 360, 0.42, 0.42, id.glowE, 3, g);
      arc(r, hx - 0.5, y, 6.5, 1.7, 0, 180, 0.48, 0.48, id.glowE, 4, g);
      break;
    }
    case 'leaves': {
      const R = rng(c.o.seed + 55);
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.0 + i / 6.0);
        const lx = hx - 0.5 + Math.cos(a) * 8.0, ly = hy - 2.0 + Math.sin(a) * 6.4;
        const dx = Math.cos(a + 0.9) * 2.4, dy = Math.sin(a + 0.9) * 2.4;
        r.capsule(lx - dx * 0.5, ly - dy * 0.5, lx + dx, ly + dy, 1.5, 0.3, id.leaf, { g });
        if (R() < 0.4) r.px(lx, ly, id.leaf, 4);
      }
      // sprout on top
      r.line(hx - 1, hy - 8.5, hx - 1.5, hy - 11, id.leaf, 1);
      r.capsule(hx - 1.5, hy - 11, hx + 2 - pose.sway * 0.2, hy - 12.5, 1.2, 0.4, id.leaf, { g });
      r.capsule(hx - 1.5, hy - 11, hx - 4.5 - pose.sway * 0.3, hy - 12.5, 1.1, 0.4, id.leaf, { g });
      break;
    }
  }
}

function drawMask(c: Ctx) {
  if (c.app.accessory !== 'mask') return;
  const { r, S, kit } = c;
  const hx = S.hx, hy = S.hy;
  // lower-face cloth mask
  r.ellipse(hx + 1.5, hy + 3.4, 7.4, 3.6, kit.id.sec, {
    g: c.G.hat, keep: (lx, ly) => ly - hy > 2.0, line: 0,
  });
  r.px(hx + 6.5, hy + 3.2, kit.id.sec, 3);
}

// ============================================================== accessories
function drawBackAccessory(c: Ctx) {
  const { r, S, kit, app, pose } = c;
  const id = kit.id, g = c.G.backAcc;
  const n = S.neckY, hp = S.hipY;
  const sw = pose.sway, lf = pose.lift;
  switch (app.accessory) {
    case 'cape': {
      const top = n + 0.5;
      const bot = -1.5 - lf * 0.6;
      const pts = [-kit.body.sh + 0.5, top, kit.body.sh - 1, top, 1, bot + 1];
      const span = 9 + sw * 1.6;
      // wavy hem
      for (let i = 0; i <= 4; i++) pts.push(1 - (i / 4) * span - sw * 0.6, bot + (i % 2 ? -1 : 0.6) - (i / 4) * lf);
      pts.push(-kit.body.sh - 1.5 - sw * 0.5, top + 4);
      r.poly(pts, id.prim, { g, bias: -0.1 });
      r.poly([-kit.body.sh + 1, top + 1, -1, top + 1, -1 - sw, bot + 1], id.primDark, { g, line: -1, clip: id.prim });
      break;
    }
    case 'wings': {
      const dark = c.o.flags.includes('elem:dark') || c.o.flags.includes('elem:void');
      const flap = Math.sin((pose.sway + pose.y) * 1.3) * 1.5 + pose.lift * 0.7;
      const m = dark ? id.ink : id.white;
      const bx = -2, by = n + 3;
      for (const k of [0, 1]) {
        const ox = k ? 3 : 0, oy = k ? -1 : 0, b = k ? 0 : -0.15;
        const tipX = bx - 13 - ox * 0.3, tipY = by - 10 - flap + oy;
        r.poly([bx + ox, by + oy, tipX + 2, tipY - 1, tipX, tipY + 3, bx - 10, by + 4, bx - 6 + ox, by + 7], m, { g, bias: b });
        // feather layers
        for (let i = 0; i < 4; i++) {
          const fx = bx - 4 - i * 2.6 + ox, fy = by + 2 - i * 2.2 - flap * 0.4 + oy;
          r.capsule(fx, fy, fx - 2.5, fy + 6 - i, 1.4, 0.6, m, { g, bias: b - 0.05 });
        }
      }
      break;
    }
    case 'tail': {
      const R = rng(c.o.seed + 12);
      const fluffy = R() < 0.5;
      const bx = -3, by = hp - 1;
      const mx = bx - 5 - sw * 0.6, my = by + 1 - lf * 0.3;
      const ex = mx - 3 - sw, ey = my - 6 - lf * 0.6;
      r.capsule(bx, by, mx, my, fluffy ? 2.2 : 1.4, fluffy ? 2.8 : 1.2, id.hair, { g });
      r.capsule(mx, my, ex, ey, fluffy ? 2.8 : 1.2, fluffy ? 1.2 : 0.6, id.hair, { g });
      if (fluffy) r.ellipse(ex, ey + 0.5, 1.8, 1.8, id.light, { g, line: -1 });
      break;
    }
    case 'scarf': {
      // trailing tails behind (wrap is drawn later in front): two flowing cloth strips
      const sx = -1.5, sy = n + 1.0;
      ribbon(r, sx, sy, sx - 5 - sw * 1.2, sy + 0.5 - lf * 0.6, sx - 9.5 - sw * 1.8, sy + 3.2 - lf * 0.9 + Math.sin(sw) * 0.8, 1.55, 1.3, id.acc, g);
      ribbon(r, sx, sy + 1.2, sx - 3.5 - sw * 0.9, sy + 3.5 - lf * 0.5, sx - 6.5 - sw * 1.2, sy + 7.5 - lf * 0.8, 1.35, 1.15, id.acc, g, -0.15);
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
  const n = S.neckY, g = c.G.neck;
  // soft wrap: a thick rounded band hugging the neck, with a fold line and a knot
  r.poly([-3.4, n - 1.0, 1.0, n - 1.5, 4.4, n - 0.6, 4.6, n + 1.6, 1.0, n + 2.4, -3.2, n + 2.0], kit.id.acc, { g, cx: 0.6, hw: 4.6 });
  arc(r, 0.6, n - 3.2, 4.2, 4.6, 60, 120, 0.12, 0.12, kit.id.acc, 1, g);
  r.ellipse(-2.2, n + 1.6, 1.4, 1.2, kit.id.acc, { g, bias: -0.05 });
}

// ============================================================== weapons
type V2 = [number, number];
function along(h: V2, ang: number, a: number, b: number): V2 {
  // a along the weapon (0 up), b across (perpendicular, + = clockwise side)
  const ux = Math.sin(rad(ang)), uy = -Math.cos(rad(ang));
  const vx = Math.cos(rad(ang)), vy = Math.sin(rad(ang));
  return [h[0] + ux * a + vx * b, h[1] + uy * a + vy * b];
}
function rpoly(h: V2, ang: number, pts: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(...along(h, ang, pts[i], pts[i + 1]));
  return out;
}

function drawWeapon(c: Ctx, layer: 'behind' | 'front') {
  const { r, S, kit, app, pose } = c;
  const id = kit.id, g = c.G.wpn;
  const h: V2 = [S.hF[0], S.hF[1]];
  const a = pose.wpn;
  const w = app.weapon;
  if (layer === 'behind') {
    // bow string hand + ball under the arm handled elsewhere
    return;
  }
  if (pose.smear) drawSmear(c);
  switch (w) {
    case 'sword': {
      r.capsule(...along(h, a, -3, 0), ...along(h, a, 1, 0), 0.9, 0.9, id.leather, { g });
      r.ellipse(...along(h, a, -3.6, 0), 1.1, 1.1, id.gold, { g });
      r.poly(rpoly(h, a, [1, -1.3, 12, -1.2, 15.5, 0, 12, 1.2, 1, 1.3]), id.metal, { g });
      r.line(...along(h, a, 2, 0), ...along(h, a, 12, 0), id.metal, 4, { g });
      r.poly(rpoly(h, a, [0.4, -3, 1.6, -3, 1.6, 3, 0.4, 3]), id.gold, { g });
      break;
    }
    case 'staff': {
      r.capsule(...along(h, a, -8, 0), ...along(h, a, 14, 0), 0.9, 0.9, id.wood, { g });
      const top = along(h, a, 16.5, 0);
      r.ellipse(top[0] - 1.5, top[1] + 0.5, 1.2, 2.2, id.gold, { g });
      r.ellipse(top[0] + 1.5, top[1] + 0.5, 1.2, 2.2, id.gold, { g });
      r.ellipse(top[0], top[1], 2.2, 2.2, id.glowE, { g });
      break;
    }
    case 'scythe': {
      r.capsule(...along(h, a, -8, 0), ...along(h, a, 18, 0), 0.9, 0.9, id.wood, { g });
      const t = along(h, a, 17, 0);
      // crescent blade curving backward
      const pts: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const k = i / 8;
        pts.push(...along(t, a, 1.5 - k * 2 - k * k * 5, -k * 15));
      }
      for (let i = 8; i >= 0; i--) {
        const k = i / 8;
        pts.push(...along(t, a, -2.6 - k * 1.2 - k * k * 3.4, -k * 13));
      }
      r.poly(pts, id.metal, { g });
      r.ellipse(t[0], t[1], 1.4, 1.4, id.gold, { g });
      break;
    }
    case 'hammer': {
      r.capsule(...along(h, a, -4, 0), ...along(h, a, 11, 0), 1.0, 1.0, id.wood, { g });
      r.poly(rpoly(h, a, [9.5, -4.5, 15, -4.5, 15, 4.5, 9.5, 4.5]), id.metal, { g });
      r.poly(rpoly(h, a, [11.5, -4.6, 13, -4.6, 13, 4.6, 11.5, 4.6]), id.acc, { g, clip: id.metal, line: -1 });
      break;
    }
    case 'pan': {
      r.capsule(...along(h, a, -2, 0), ...along(h, a, 5, 0), 0.9, 0.8, id.ink, { g });
      // pan seen at three-quarter: an ellipse in weapon space
      const ring = (ra: number, rb: number, off: number) => {
        const pts: number[] = [];
        for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; pts.push(...along(h, a, 10 + Math.cos(t) * ra, off + Math.sin(t) * rb)); }
        return pts;
      };
      r.poly(ring(5.2, 3.6, 0), id.ink, { g });
      r.poly(ring(3.9, 2.5, -0.4), id.metal, { g, line: -1, bias: -0.3 });
      const sh = along(h, a, 11.5, -1.6); r.px(sh[0], sh[1], id.metal, 4, { g });
      break;
    }
    case 'claws': {
      for (let k = -1; k <= 1; k++) {
        const s0 = along(h, a, 1, k * 1.3), s1 = along(h, a, 7.5 - Math.abs(k), k * 2.2);
        r.capsule(s0[0], s0[1], s1[0], s1[1], 0.7, 0.3, id.metal, { g });
      }
      break;
    }
    case 'shuriken': {
      if (pose.thrown === undefined || pose.thrown <= 0) drawStar(c, h[0] + 1, h[1] - 1, 2.8, a);
      else {
        const tx = h[0] + 4 + pose.thrown * 14, ty = h[1] - 2;
        drawStar(c, tx, ty, 2.8, a + pose.thrown * 180);
        r.line(tx - 4, ty, tx - 9, ty, id.smear, 3);
      }
      break;
    }
    case 'bow': {
      const draw = pose.bow ?? 0;
      const top = along(h, a, 11, -2), bot = along(h, a, -11, -2);
      const mid1 = along(h, a, 6, 1.6), mid2 = along(h, a, -6, 1.6);
      r.capsule(h[0], h[1], mid1[0], mid1[1], 1.0, 0.9, id.wood, { g });
      r.capsule(mid1[0], mid1[1], top[0], top[1], 0.9, 0.6, id.wood, { g });
      r.capsule(h[0], h[1], mid2[0], mid2[1], 1.0, 0.9, id.wood, { g });
      r.capsule(mid2[0], mid2[1], bot[0], bot[1], 0.9, 0.6, id.wood, { g });
      const pull: V2 = draw > 0 ? [S.hB[0], S.hB[1]] : along(h, a, 0, -2 - draw);
      r.line(top[0], top[1], pull[0], pull[1], id.white, 3, { g });
      r.line(pull[0], pull[1], bot[0], bot[1], id.white, 3, { g });
      if (draw > 0.3) {
        r.line(pull[0], pull[1], h[0] + 5, h[1], id.wood, 3, { g });
        r.px(h[0] + 5, h[1], id.metal, 4); r.px(h[0] + 6, h[1], id.metal, 3);
      }
      break;
    }
    case 'book': {
      const open = pose.bookOpen ?? 0;
      const p = along(h, 0, 2.5, 1.5);
      if (open > 0.4) {
        r.poly([p[0] - 5, p[1] - 1, p[0], p[1] + 0.5, p[0] + 5, p[1] - 1, p[0] + 5, p[1] + 2.5, p[0], p[1] + 3.5, p[0] - 5, p[1] + 2.5], id.prim, { g });
        r.poly([p[0] - 4.5, p[1] - 1.6, p[0], p[1] - 0.2, p[0] + 4.5, p[1] - 1.6, p[0] + 4.5, p[1] + 1.6, p[0], p[1] + 2.6, p[0] - 4.5, p[1] + 1.6], id.white, { g, line: 1 });
        r.line(p[0], p[1] - 0.2, p[0], p[1] + 2.4, id.white, 1, { g });
        r.px(p[0] - 2.5, p[1] + 0.5, id.glowE, 4); r.px(p[0] + 2.5, p[1] + 0.5, id.glowE, 4);
      } else {
        r.rect(p[0] - 3, p[1] - 4, 6, 7.5, id.prim, { g });
        r.rect(p[0] + 2, p[1] - 3.5, 1.2, 6.5, id.white, { g, line: -1 });
        r.rect(p[0] - 1.5, p[1] - 1.5, 2.5, 2.5, id.gold, { g, line: -1 });
      }
      break;
    }
  }
}

function drawStar(c: Ctx, x: number, y: number, R: number, ang: number) {
  const pts: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rad(ang + i * 45), rr = i % 2 === 0 ? R : R * 0.38;
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.r.poly(pts, c.kit.id.metal, { g: c.G.wpn });
  c.r.px(x, y, c.kit.id.ink, 1);
}

function drawSmear(c: Ctx) {
  const { r, S, pose, kit } = c;
  const [a0r, a1, R] = pose.smear!;
  const a0 = a1 > a0r ? Math.max(a0r, a1 - 120) : Math.min(a0r, a1 + 120);
  const piv: V2 = pose.slashB ? [S.sB[0], S.sB[1]] : [S.sF[0], S.sF[1]];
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
    for (let i = 0; i < 3; i++) r.line(h[0] - 4 - i, h[1] - 2 + i * 2, h[0] - 9 - i * 2, h[1] - 2 + i * 2, id.smear, 3, { g });
  }
  if (pose.cast && pose.cast > 0.05) {
    const h = S.hF;
    const rr = 0.8 + pose.cast * 2.2;
    r.ellipse(h[0] + 1, h[1] - 1, rr, rr, id.elemE, { g });
    if (pose.cast > 0.5) {
      r.px(h[0] - 2, h[1] - 4, id.elemE, 4); r.px(h[0] + 4, h[1] - 3, id.elemE, 3); r.px(h[0] + 1, h[1] + 3, id.elemE, 3);
    }
  }
  if (app.weapon === 'ball') {
    let b: V2 | undefined = pose.ball as V2 | undefined;
    if (!b && pose.view !== 'back' && pose.rot === undefined) {
      // tucked under the back arm
      b = [S.hB[0] - 1 - c.r.T.ox + c.r.T.ox, S.hB[1] - 1];
    }
    if (b) drawBall(c, b[0], b[1], pose.ballSpin ?? 0);
  }
}

function drawBall(c: Ctx, x: number, y: number, spin: number) {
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
