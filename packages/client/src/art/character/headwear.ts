// ---------------------------------------------------------------------------
// Headwear with variants (style.headVariant, see style.ts HEAD_VARIANTS):
// bands (cloth / plate / sweat / bandana), ten hats, three crowns, four
// helmets, four horn shapes and six animal ears. Coordinates are head-local
// around (S.hx, S.hy); the skull is ~8.2 × 7.5, hair adds ~1.
// ---------------------------------------------------------------------------
import { Ctx, arc, hairLock, starPts, flow, streamer, crease } from './ctx';
import { rng } from '../core/rng';
import type { GCtx } from './gear/body';
import { drawWearHat, isWearHat, wearCaps } from './wear';

/** Does this headwear press the crown of the hair flat? */
export function capsHair(app: Ctx['app'], hv: string | undefined): boolean {
  if (isWearHat(hv)) return wearCaps(hv);
  switch (app.headwear) {
    case 'hood': case 'hat': case 'strawhat': case 'helmet': return true;
    case 'headband': return hv === 'bandana';
    default: return false;
  }
}

/** Headwear is authored for a ~8.2-wide skull: scale it about the head centre to the actual head size. */
export function drawHeadwear(c: Ctx) {
  const k = c.kit.body.headRx / 8.2;
  if (Math.abs(k - 1) < 0.01) { paintHeadwear(c); return; }
  const r = c.r, T0 = { ...r.T }, hx = c.S.hx, hy = c.S.hy;
  r.setT({ ox: T0.ox + T0.sx * (1 - k) * (hx - T0.shear * hy), oy: T0.oy + T0.sy * hy * (1 - k), sx: T0.sx * k, sy: T0.sy * k });
  // inside the scaled space the skull is the authored size
  const B = c.kit.body;
  const cs: Ctx = { ...c, kit: { ...c.kit, body: { ...B, headRx: B.headRx / k, headRy: B.headRy / k } } };
  try { paintHeadwear(cs); } finally { r.setT(T0); }
}

/** Material ids with the hat's own colour in place of the clothes' ones. */
function hatIds(c: Ctx, hv: string): Record<string, number> {
  const id = c.kit.id, h = id.hat;
  if (h === undefined) return id;
  return { ...id, prim: h, felt: h, leather: h, metalT: h, cloth: h, ...(hv === 'cap' ? { sec: h } : {}), ...(hv === 'beanie' ? { acc: h } : {}) };
}

function paintHeadwear(c: Ctx) {
  const { r, S, kit, app, pose } = c;
  const id = kit.id, g = c.G.hat;
  const hx = S.hx, hy = S.hy;
  const B = kit.body;
  const sw = pose.sway, lf = pose.lift;
  const hv = c.st.headVariant;
  const back = c.back;
  // ears / horns may be skin-tinted for creature looks
  const furM = c.st.bodyTint ? id.skin : id.hair;
  if (hv && isWearHat(hv)) { drawWearHat(c as GCtx, hv); return; }
  switch (app.headwear) {
    case 'hood': {
      r.ellipse(hx - 0.8, hy - 0.8, B.headRx + 1.6, B.headRy + 1.4, (id.hat ?? id.prim), {
        g, keep: (lx, ly) => back || ((lx - hx - 4.2) / 6.8) ** 2 + ((ly - hy - 2.4) / 6.4) ** 2 > 1,
      });
      r.poly([hx - 8, hy - 3, hx - 5, hy - 6, hx - 11 - sw * 0.8, hy + 1 - lf * 0.5], (id.hat ?? id.prim), { g });
      if (!back) {
        arc(r, hx + 4.2, hy + 2.4, 7.0, 6.6, 150, 285, 0.45, 0.2, (id.hat ?? id.prim), 1, g);
        arc(r, hx + 4.2, hy + 2.4, 7.2, 6.8, 190, 290, 0.3, 0.3, id.trim, 3, g);
        const hg = c.G.hair;
        for (const [tx, ty] of [[-0.4, -1.2], [2.4, -0.7], [5.0, -1.1], [7.3, -2.0]] as const) {
          hairLock(r, hx + tx - 1.6, hy - 5.6, hx + tx, hy + ty, 2.0, 0.6, id.hair, hg);
        }
      }
      break;
    }
    case 'hat': drawHat(c, hv ?? 'wizard'); break;
    case 'strawhat': {
      r.ellipse(hx - 0.5, hy - 7.6, 6.6, 4.4, id.straw, { g });
      r.ellipse(hx - 0.3, hy - 4.8, 12.2, 2.5, id.straw, { g, bias: -0.04 });
      r.rect(hx - 6.6, hy - 7.2, 13, 1.7, id.red, { g, clip: id.straw, line: -1 });
      for (let i = -10; i <= 10; i += 3) r.px(hx + i, hy - 4.4, id.straw, 1, { g });
      for (let i = -4; i <= 4; i += 3) r.px(hx + i, hy - 10, id.straw, 2, { g });
      break;
    }
    case 'crown': {
      const base = hy - 7.2;
      if (hv === 'circlet') {
        // thin gold band across the forehead with a teardrop gem
        const bandY = (X: number) => hy - 4.6 - 0.5 * Math.cos(((X + 0.4) / 9) * Math.PI * 0.5) + (X > 0 ? X * 0.06 : 0);
        const pts: number[] = [], bot: number[] = [];
        for (let i = 0; i <= 8; i++) { const X = -8.8 + (i / 8) * 17.7; pts.push(hx + X, bandY(X)); bot.push(hx + X, bandY(X) + 0.8); }
        for (let i = bot.length - 2; i >= 0; i -= 2) pts.push(bot[i], bot[i + 1]);
        r.poly(pts, id.gold, { g, line: 0 });
        if (!back) {
          const gx = hx + 4.2, gy = bandY(4.2) + 0.4;
          r.poly([gx, gy - 1.5, gx + 1.1, gy + 0.2, gx, gy + 1.7, gx - 1.1, gy + 0.2], id.gemE, { g: r.newGroup(), line: 0 });
          r.px(gx - 0.6, gy - 0.6, id.white, 4, { g, r: 0.22 });
        }
      } else if (hv === 'laurel') {
        // leaf wreath (gold leaves)
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * (1.05 + i * 0.095);
          const lx = hx - 0.5 + Math.cos(a) * 8.4, ly = hy - 2.6 + Math.sin(a) * 6.2;
          const dx = Math.cos(a + 1.3) * 1.9, dy = Math.sin(a + 1.3) * 1.9;
          r.capsule(lx, ly, lx + dx, ly + dy, 0.9, 0.2, id.gold, { g: r.newGroup() });
          r.capsule(lx, ly, lx - dy * 0.6, ly + dx * 0.6 - 0.6, 0.8, 0.2, id.gold, { g: r.newGroup() });
        }
      } else {
        r.rect(hx - 5.5, base, 11, 2.4, id.gold, { g });
        for (let i = 0; i < 5; i++) {
          const x = hx - 5 + i * 2.5;
          r.poly([x - 1.2, base + 0.5, x + 1.2, base + 0.5, x, base - (i % 2 === 0 ? 3.8 : 2.4)], id.gold, { g, line: -1 });
        }
        r.px(hx, base + 1, id.red, 3); r.px(hx - 3, base + 1, id.acc, 3); r.px(hx + 3, base + 1, id.acc, 3);
        r.px(hx - 5, base - 3.6, id.glowE, 4); r.px(hx, base - 3.6, id.glowE, 4); r.px(hx + 5, base - 3.6, id.glowE, 4);
      }
      break;
    }
    case 'horns': {
      const both = [-1, 1];
      for (const k of both) {
        const bx = hx + (k < 0 ? -4.5 : 3.0), by = hy - 6;
        const bias = k < 0 ? -0.15 : 0;
        const o = { g: r.newGroup(), bias };
        if (hv === 'antlers') {
          const tx = bx - 2 + k * 1.5 - (k < 0 ? 1.5 : 0), ty = by - 9;
          r.capsule(bx, by, tx, ty, 1.1, 0.55, id.wood, o);
          r.capsule(bx + (tx - bx) * 0.4, by + (ty - by) * 0.4, bx + (tx - bx) * 0.4 + 3 * (k < 0 ? -1 : 1), by + (ty - by) * 0.4 - 2.5, 0.7, 0.3, id.wood, o);
          r.capsule(bx + (tx - bx) * 0.75, by + (ty - by) * 0.75, bx + (tx - bx) * 0.75 + 2.5 * (k < 0 ? -1 : 1), by + (ty - by) * 0.75 - 2.2, 0.6, 0.25, id.wood, o);
          r.capsule(tx, ty, tx - 1.5, ty - 1.8, 0.55, 0.2, id.wood, o);
        } else if (hv === 'curled') {
          // ram horn: rises above the ear, curls back and down around it (the far one mostly hidden)
          const near = k < 0;
          const cx = near ? hx - 5.2 : hx + 1.6, cy = near ? hy - 3.2 : hy - 5.6;
          const R0 = near ? 3.4 : 2.4;
          const n = 9;
          for (let i = 0; i < n; i++) {
            const t0 = i / n, t1 = (i + 1) / n;
            const a0 = (-40 - t0 * 270) * Math.PI / 180, a1 = (-40 - t1 * 270) * Math.PI / 180;
            const r0 = R0 * (1 - t0 * 0.4), r1 = R0 * (1 - t1 * 0.4);
            const w0 = (near ? 1.6 : 1.2) * (1 - t0 * 0.65), w1 = (near ? 1.6 : 1.2) * (1 - t1 * 0.65);
            r.capsule(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0, cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1, w0, w1, id.bone, o);
          }
          for (let i = 0; i < 4; i++) { const a = (-60 - i * 50) * Math.PI / 180, rr = R0 * (1 - i * 0.08); r.capsule(cx + Math.cos(a) * (rr - 1.2), cy + Math.sin(a) * (rr - 1.2), cx + Math.cos(a) * (rr + 1.2), cy + Math.sin(a) * (rr + 1.2), 0.1, 0.1, id.bone, { clip: id.bone, line: -1, level: 1 }); }
        } else if (hv === 'small') {
          r.poly([bx - 1.3, by + 1, bx + 1.3, by + 1, bx + (k < 0 ? -0.8 : 0.4), by - 2.6], id.bone, o);
        } else {
          // straight: long swept-back demon horns
          const mx = bx + (k < 0 ? -2.5 : 0.5), my = by - 4.5;
          const ex = mx - 4, ey = my - 4.2;
          r.capsule(bx, by, mx, my, 1.8, 1.2, id.bone, o);
          r.capsule(mx, my, ex, ey, 1.2, 0.25, id.bone, o);
          r.capsule(bx - 0.5, by - 1, mx - 0.4, my, 0.16, 0.16, id.bone, { clip: id.bone, line: -1, level: 1 });
        }
      }
      break;
    }
    case 'ears': drawEars(c, hv ?? 'cat', furM); break;
    case 'headband': {
      if (hv === 'bandana') { drawBandana(c); break; }
      const sweat = hv === 'sweatband';
      const plate = hv === 'plate-band';
      const m = sweat ? id.white : plate ? id.felt : id.cloth;
      const y = hy - 5.0;
      const th = sweat ? 2.4 : 1.8;
      const bandY = (X: number) => y + 0.5 * Math.cos(((X + 0.4) / 9) * Math.PI * 0.5) * -1 + (X > 0 ? X * 0.06 : 0);
      if (back) { r.rect(hx - 8.8, y, 17.6, th, m, { g, clipAny: true }); }
      else {
        const top: number[] = [], bot: number[] = [];
        for (let i = 0; i <= 8; i++) {
          const X = -8.9 + (i / 8) * 17.9;
          top.push(hx + X, bandY(X) - 0.1);
          bot.push(hx + X, bandY(X) + th);
        }
        const B2: number[] = [];
        for (let i = bot.length - 2; i >= 0; i -= 2) B2.push(bot[i], bot[i + 1]);
        r.poly([...top, ...B2], m, { g });
        if (sweat) {
          // terry stripe
          r.capsule(hx - 8.6, bandY(-8.6) + 1.2, hx + 9, bandY(9) + 1.2, 0.35, 0.35, id.trim, { clip: m, line: -1 });
        } else if (plate) {
          const px0 = hx + 1.2, py0 = bandY(3.8) - 0.55;
          r.poly([px0, py0 + 0.2, px0 + 5.4, py0, px0 + 5.4, py0 + 2.7, px0, py0 + 2.9], id.metal, { g });
          const R = rng(c.o.seed + 101);
          const k = R.int(0, 2);
          const ex = px0 + 2.7, ey = py0 + 1.4;
          if (k === 0) arc(r, ex, ey, 1.0, 0.75, 200, 520, 0.14, 0.14, id.metal, 0, g);
          else if (k === 1) { r.line(ex - 1.4, ey + 0.3, ex - 0.5, ey - 0.6, id.metal, 0, { w: 0.25, g }); r.line(ex - 0.5, ey - 0.6, ex + 0.4, ey + 0.3, id.metal, 0, { w: 0.25, g }); }
          else { r.ellipse(ex - 0.8, ey, 0.4, 0.4, id.metal, { g, level: 0, line: -1 }); r.ellipse(ex + 0.8, ey, 0.4, 0.4, id.metal, { g, level: 0, line: -1 }); }
        } else {
          // cloth: soft folds across the band
          for (const X of [-4, 0.5, 5]) r.capsule(hx + X, bandY(X) + 0.2, hx + X + 0.7, bandY(X) + th - 0.2, 0.12, 0.12, m, { clip: m, line: -1, level: 1 });
        }
      }
      if (!sweat) {
        const kx = hx - 8.4, ky = bandY(-8.4) + 0.9;
        const long = plate ? 1 : 1.5;
        streamer(r, flow(kx, ky + 0.3, 4.6 * long, 0.62, sw, lf, { wave: 0.16, N: 7 }), 0.7, 0.95, m, { g: r.newGroup(), bias: -0.12 });
        streamer(r, flow(kx, ky, 5.6 * long, 1.0, sw, lf, { wave: 0.2, N: 7 }), 0.75, 1.05, m, { g: r.newGroup() });
        r.ellipse(kx + 0.2, ky, 1.0, 0.9, m, { g });
      }
      break;
    }
    case 'helmet': drawHelmet(c, hv ?? 'visor'); break;
    case 'halo': {
      const bob = pose.lift * 0.3;
      const y = hy - 12.5 - bob;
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
        r.capsule(lx - dx * 0.5, ly - dy * 0.5, lx + dx, ly + dy, 1.5, 0.3, id.leaf, { g: r.newGroup() });
        if (R() < 0.4) r.px(lx, ly, id.leaf, 4);
      }
      r.line(hx - 1, hy - 8.5, hx - 1.5, hy - 11, id.leaf, 1);
      r.capsule(hx - 1.5, hy - 11, hx + 2 - pose.sway * 0.2, hy - 12.5, 1.2, 0.4, id.leaf, { g });
      r.capsule(hx - 1.5, hy - 11, hx - 4.5 - pose.sway * 0.3, hy - 12.5, 1.1, 0.4, id.leaf, { g });
      break;
    }
  }
}

function drawBandana(c: Ctx) {
  const { r, S, kit, pose } = c;
  const id = hatIds(c, 'bandana'), g = c.G.hat;
  const hx = S.hx, hy = S.hy, sw = pose.sway, lf = pose.lift;
  const m = id.cloth;
  // cloth over the crown, edge across the forehead, knot + tails at the back
  r.ellipse(hx - 0.8, hy - 2.2, kit.body.headRx + 1.0, kit.body.headRy + 0.6, m, { g, keep: (lx, ly) => ly - hy < -4.2 + Math.max(0, -(lx - hx) - 4) * 0.5 });
  // polka dots
  for (const [dx, dy] of [[-4, -7], [0, -8.6], [3.6, -6.6], [-6.5, -4.4], [-1.5, -5.2]] as const) r.ellipse(hx + dx, hy + dy, 0.55, 0.5, id.white, { clip: m, line: -1, level: 3 });
  const kx = hx - 8.6, ky = hy - 4;
  r.ellipse(kx, ky, 1.3, 1.1, m, { g });
  streamer(r, flow(kx, ky + 0.3, 5.4, 0.25, sw, lf, { N: 6 }), 0.7, 0.9, m, { g: r.newGroup(), bias: -0.1 });
  streamer(r, flow(kx, ky, 5.8, 0.62, sw, lf, { N: 6 }), 0.75, 1.0, m, { g: r.newGroup() });
}

function drawHat(c: Ctx, hv: string) {
  const { r, S, kit, pose } = c;
  const id = hatIds(c, hv), g = c.G.hat;
  const hx = S.hx, hy = S.hy, sw = pose.sway, lf = pose.lift;
  switch (hv) {
    case 'witch': {
      r.ellipse(hx, hy - 5.0, 12.5, 2.4, id.felt, { g, bias: -0.05 });
      r.poly([hx - 6.2, hy - 5.6, hx + 5.2, hy - 5.6, hx + 1 - sw * 0.3, hy - 12, hx - 2 - sw * 0.6, hy - 16, hx - 8 - sw, hy - 18.5 - lf * 0.4, hx - 4.6, hy - 13.6], id.felt, { g: r.newGroup() });
      r.rect(hx - 6, hy - 7.6, 11.2, 1.8, id.trim, { clip: id.felt, line: -1 });
      r.rect(hx - 1.2, hy - 7.9, 2.4, 2.4, id.gold, { g, line: 0 });
      r.rect(hx - 0.5, hy - 7.2, 1, 1, id.felt, { clip: id.gold, line: -1, level: 1 });
      break;
    }
    case 'top': {
      r.ellipse(hx - 0.2, hy - 5.6, 9.5, 1.8, id.felt, { g });
      r.poly([hx - 5, hy - 6, hx + 4.5, hy - 6, hx + 4.9, hy - 15.5, hx - 5.4, hy - 15.5], id.felt, { g: r.newGroup() });
      r.ellipse(hx - 0.25, hy - 15.5, 5.15, 1.1, id.felt, { g, level: 2.6, line: 0 });
      r.rect(hx - 5.2, hy - 8.6, 10, 1.9, id.trim, { clip: id.felt, line: -1 });
      break;
    }
    case 'cap': {
      // baseball cap: dome + forward visor + button
      r.ellipse(hx - 0.8, hy - 3.6, 8.8, 6.4, id.prim, { g, keep: (_lx, ly) => ly - hy < -3.4 });
      r.poly([hx + 3, hy - 4.6, hx + 12.5, hy - 3.2, hx + 12.8, hy - 2.2, hx + 3.5, hy - 3.0], id.sec, { g: r.newGroup() });
      r.capsule(hx - 0.5, hy - 9.9, hx - 0.5, hy - 9.9, 0.8, 0.8, id.sec, { g });
      for (const a of [-1, 1]) r.capsule(hx - 0.5, hy - 9.6, hx - 0.5 + a * 5, hy - 4.6, 0.12, 0.12, id.prim, { clip: id.prim, line: -1, level: 1 });
      r.ellipse(hx + 1.5, hy - 6.4, 1.6, 1.3, id.emblemBg, { clip: id.prim, line: -1 });
      break;
    }
    case 'beret': {
      r.ellipse(hx - 1.5, hy - 6.6, 9.2, 3.8, id.prim, { g });
      r.capsule(hx - 0.8, hy - 10.2, hx - 0.4, hy - 11.4, 0.4, 0.3, id.prim, { g });
      r.capsule(hx - 8.6, hy - 5.2, hx + 6.8, hy - 5.0, 0.6, 0.6, id.trim, { g, line: 0 });
      if ((c.o.seed >> 4) % 2) r.capsule(hx - 6, hy - 6.5, hx - 10 - sw, hy - 12 - lf * 0.5, 1.2, 0.4, id.acc, { g: r.newGroup() });
      break;
    }
    case 'tricorn': {
      // three-cornered hat: crown + brim folded up into points
      r.ellipse(hx - 0.8, hy - 7.6, 6.4, 3.6, id.felt, { g });
      r.poly([hx - 12, hy - 7.5, hx - 6, hy - 5, hx + 2, hy - 4.6, hx + 10, hy - 6.4, hx + 8.6, hy - 9.6, hx + 1, hy - 7.0, hx - 7, hy - 8.4], id.felt, { g: r.newGroup() });
      arc(r, hx - 0.5, hy - 2.8, 10, 2.6, 195, 340, 0.4, 0.4, id.gold, 2.6, g);
      r.ellipse(hx + 1.2, hy - 6.3, 1.0, 1.0, id.gold, { g });
      break;
    }
    case 'wide': {
      // wide brim, low crown with a dent and a band (traveller)
      r.ellipse(hx - 0.3, hy - 4.6, 13.5, 2.3, id.leather, { g, bias: -0.04 });
      r.poly([hx - 6, hy - 5, hx + 5.6, hy - 5, hx + 4.6, hy - 11, hx + 1, hy - 10, hx - 2, hy - 11.4, hx - 5.4, hy - 10.6], id.leather, { g: r.newGroup() });
      r.rect(hx - 6, hy - 7.2, 11.6, 1.6, id.trim, { clip: id.leather, line: -1 });
      break;
    }
    case 'beanie': {
      r.ellipse(hx - 0.6, hy - 3.8, 9.2, 7.0, id.acc, { g, keep: (_lx, ly) => ly - hy < -3.6 });
      for (let i = -3; i <= 3; i++) r.capsule(hx - 0.6 + i * 2.2, hy - 10, hx - 0.6 + i * 2.6, hy - 5.5, 0.14, 0.14, id.acc, { clip: id.acc, line: -1, level: 1.2 });
      r.poly([hx - 9.6, hy - 6.2, hx + 8.6, hy - 6.2, hx + 8.8, hy - 3.6, hx - 9.8, hy - 3.6], id.acc, { g: r.newGroup(), bias: 0.05 });
      r.ellipse(hx - 2, hy - 11.6, 2.2, 2.0, id.white, { g: r.newGroup() });
      break;
    }
    case 'chef': {
      r.rect(hx - 5.5, hy - 9.6, 10.4, 4.6, id.white, { g });
      for (const [dx, dy, rr] of [[-4, -12, 3.6], [0.4, -13.4, 4.0], [4, -11.6, 3.4]] as const) r.ellipse(hx + dx, hy + dy, rr, rr * 0.86, id.white, { g: r.newGroup() });
      r.rect(hx - 5.6, hy - 7.0, 10.6, 0.3, id.white, { clip: id.white, line: -1, level: 1 });
      break;
    }
    case 'fedora': {
      r.ellipse(hx - 0.3, hy - 5.2, 10.6, 2.0, id.felt, { g });
      r.poly([hx - 5.6, hy - 5.6, hx + 5, hy - 5.6, hx + 4.2, hy - 11, hx + 0.5, hy - 10, hx - 2.5, hy - 11.6, hx - 5.2, hy - 10.4], id.felt, { g: r.newGroup() });
      r.rect(hx - 5.6, hy - 7.8, 10.6, 1.8, id.sec, { clip: id.felt, line: -1 });
      r.capsule(hx - 2.2, hy - 11.2, hx - 0.8, hy - 8.4, 0.2, 0.2, id.felt, { clip: id.felt, line: -1, level: 1 });
      break;
    }
    default: { // wizard: pointed with a bent tip + stars
      r.poly([hx - 6, hy - 6, hx + 5.5, hy - 6, hx - 1 - sw * 0.5, hy - 15, hx - 6 - sw, hy - 17 - lf * 0.4, hx - 3.5, hy - 13], id.prim, { g: r.newGroup() });
      r.ellipse(hx, hy - 5.2, 11, 2.2, id.prim, { g, bias: -0.05 });
      r.rect(hx - 5.6, hy - 7.6, 11, 1.6, id.trim, { g, clip: id.prim, line: -1 });
      r.poly(starPts(hx - 1.6, hy - 11, 1.2, 0.5, 5), id.gold, { g, line: -1 });
      r.px(hx + 2, hy - 9.5, id.gold, 4, { g, r: 0.3 });
      break;
    }
  }
}

function drawHelmet(c: Ctx, hv: string) {
  const { r, S, kit, pose } = c;
  const id = hatIds(c, hv), g = c.G.hat;
  const hx = S.hx, hy = S.hy, B = kit.body, sw = pose.sway, lf = pose.lift;
  const back = c.back;
  const open = hv === 'open';
  r.ellipse(hx - 0.4, hy - 1.5, B.headRx + 1.2, B.headRy + 0.8, id.metalT, {
    g, keep: (lx, ly) => back || (open ? ly - hy < -3.6 : ((lx - hx - 4.0) / 6.3) ** 2 + ((ly - hy - 2.2) / 5.4) ** 2 > 1),
  });
  if (!back && !open) arc(r, hx + 4.0, hy + 2.2, 6.5, 5.6, 195, 300, 0.55, 0.4, id.metalT, 3, g);
  if (open && !back) {
    arc(r, hx - 0.4, hy - 1.5, B.headRx + 1.2, B.headRy + 0.8, 200, 340, 0.6, 0.6, id.gold, 2.4, g, { keep: (_lx, ly) => ly - hy > -5.2 });
    r.capsule(hx + 4.8, hy - 4, hx + 4.8, hy + 1.6, 0.6, 0.45, id.metalT, { g }); // nose guard
  }
  arc(r, hx - 0.4, hy - 1.5, B.headRx + 0.4, B.headRy, 215, 280, 0.35, 0.35, id.metalT, 1, g);
  if (hv === 'visor' && !back) {
    // a raised visor brim over the face opening
    r.poly([hx - 1, hy - 4.8, hx + 9.6, hy - 3.6, hx + 10, hy - 2.2, hx + 0, hy - 2.8], id.metalT, { g: r.newGroup() });
    for (let i = 0; i < 3; i++) r.capsule(hx + 2 + i * 2.4, hy - 3.9, hx + 2.6 + i * 2.4, hy - 3.1, 0.18, 0.18, id.metalT, { clip: id.metalT, line: -1, level: 0.6 });
  }
  if (hv === 'winged') {
    for (const k of [0, 1]) {
      const bx = hx - 5 + k * 3, by = hy - 4 - k;
      const o = { g: r.newGroup(), bias: k ? 0 : -0.15 };
      for (let i = 0; i < 3; i++) r.capsule(bx, by + i * 0.8, bx - 5 - i * 1.2 - sw * 0.3, by - 5 + i * 2 - lf * 0.3, 1.0, 0.35, id.white, o);
    }
  } else if (hv === 'horned') {
    for (const k of [-1, 1]) {
      const bx = hx + (k < 0 ? -5 : 3.2), by = hy - 6.8;
      r.capsule(bx, by, bx + (k < 0 ? -3.5 : 1.8), by - 4, 1.4, 0.9, id.bone, { g: r.newGroup(), bias: k < 0 ? -0.15 : 0 });
      r.capsule(bx + (k < 0 ? -3.5 : 1.8), by - 4, bx + (k < 0 ? -3 : 3.6), by - 7.5, 0.9, 0.2, id.bone, { g: r.newGroup(), bias: k < 0 ? -0.15 : 0 });
    }
  } else if (!open) {
    // plume: a crest of feathers arching over the crown and streaming back
    for (let i = 0; i < 3; i++) {
      const p = flow(hx - 0.6 - i * 1.3, hy - 8.6 - i * 0.1, 12.5 - i * 2.2, 2.05 - i * 0.2, sw, lf * 0.6, { wave: 0.1 - 0.5 * 0.6, N: 8 });
      const g2 = r.newGroup();
      for (let k = 0; k < 8; k++) r.capsule(p[k][0], p[k][1], p[k + 1][0], p[k + 1][1], 1.5 - Math.abs(k - 3) * 0.16, 1.5 - Math.abs(k - 2) * 0.2, id.red, { g: g2, bias: -0.08 * i });
      crease(r, p[1][0], p[1][1], p[5][0], p[5][1], id.red, 0.8);
    }
  }
}

function drawEars(c: Ctx, hv: string, furM: number) {
  const { r, S, kit, pose } = c;
  const id = kit.id;
  const hx = S.hx, hy = S.hy, lf = pose.lift, sw = pose.sway;
  const tallHair = c.hs === 12 || c.hs === 13 || c.hs === 17 || c.hs === 9 ? 3 : c.hs === 1 ? 2 : 0.5;
  for (const k of [0, 1]) {
    const g = r.newGroup();
    const bias = k ? 0 : -0.15;
    const bx = hx - 5 + k * 7, by = hy - 7.2 - tallHair;
    const tipBack = -pose.sway * 0.2;
    switch (hv) {
      case 'bear':
        r.ellipse(bx, by, 2.4, 2.2, furM, { g, bias });
        r.ellipse(bx + 0.3, by + 0.2, 1.2, 1.1, id.earIn, { g, line: -1 });
        break;
      case 'mouse':
        r.ellipse(bx - 0.6 + k * 0.6, by - 1.8, 3.6, 3.4, furM, { g, bias });
        r.ellipse(bx - 0.3 + k * 0.6, by - 1.6, 2.2, 2.1, id.earIn, { g, line: -1 });
        break;
      case 'rabbit': {
        const tx = bx - 1.5 + tipBack - k * 0.5, ty = by - 11 - lf * 0.3;
        r.poly([bx - 1.7, by + 1, bx + 1.7, by + 0.8, tx + 1.6, ty + 2, tx, ty, tx - 1.6, ty + 2.6], furM, { g, bias });
        r.poly([bx - 0.6, by + 0.4, bx + 0.8, by + 0.3, tx + 0.6, ty + 2.6, tx - 0.4, ty + 2.8], id.earIn, { g, line: -1 });
        if (k === 0) r.capsule(tx - 0.6, ty + 2.6, tx + 2, ty + 4.2, 0.4, 0.4, furM, { g }); // a floppy fold on the back ear
        break;
      }
      case 'fox': case 'wolf': {
        const tall = hv === 'fox' ? 7.2 : 6.2;
        const tx = bx - 0.6 + tipBack - (hv === 'wolf' ? 0.8 : 0), ty = by - tall - lf * 0.3;
        r.poly([bx - 2.8, by + 1.2, bx + 2.4, by + 0.8, tx, ty], furM, { g, bias });
        r.poly([bx - 1.3, by + 0.6, bx + 1.1, by + 0.4, tx + 0.1, ty + 2.6], hv === 'fox' ? id.white : id.earIn, { g, line: -1 });
        // dark tips (fox) / tufts (wolf)
        if (hv === 'fox') r.poly([tx - 0.9, ty + 1.8, tx + 0.9, ty + 1.6, tx, ty], id.ink, { clip: furM, line: -1, level: 1 });
        else r.capsule(tx - 1.2, ty + 3, tx - 2.4, ty + 4.4, 0.5, 0.2, furM, { g });
        break;
      }
      default: { // cat
        const tx = bx - 0.6 - sw * 0.2, ty = by - 5.8 - lf * 0.3;
        r.poly([bx - 2.4, by + 1, bx + 2.2, by + 0.6, tx, ty], furM, { g, bias });
        r.poly([bx - 1.1, by + 0.4, bx + 0.9, by + 0.2, bx - 0.4, by - 3.4], id.earIn, { g, line: -1 });
      }
    }
  }
}
