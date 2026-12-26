// ---------------------------------------------------------------------------
// Face: hi-res anime eyes (iris colour from style.eyeColor), five brow shapes,
// marks (scar, whiskers, freckles, tattoo, stripes, gem, blush, eyepatch),
// facial hair and a small expressive mouth. 3/4 view facing right: the near
// eye (x+0.5) is larger, the far eye (x+5.5) slightly foreshortened.
// ---------------------------------------------------------------------------
import type { RGB } from '../core/color';
import { mix } from '../core/color';
import { Ctx, arc, rad } from './ctx';

/** Face geometry (head-local units, relative to S.hx / S.hy). */
export const FACE = {
  /** near / far eye centres */
  eyeN: [0.75, 2.4] as const, eyeF: [6.5, 2.3] as const,
  mouth: [3.75, 5.75] as const,
};

export function drawFace(c: Ctx) {
  const { r, S, kit, app, pose, st } = c;
  const id = kit.id;
  const x = S.hx, y = S.hy;
  const es = app.eyeStyle % 6;
  const glowEyes = es === 5 || c.o.flags.includes('celestial') || c.o.rank === 'S';
  const angry = pose.eyes === 'focus' || pose.eyes === 'wince';
  const surprised = pose.eyes === 'open' && (pose.mouth === 'open' || pose.mouth === 'roar');
  const happy = pose.eyes === 'closed' && (pose.mouth === 'smile' || pose.mouth === 'open');
  const hurt = pose.eyes === 'wince' || pose.eyes === 'dead';
  const g = c.G.head;
  const L = { line: -1, g };
  const mark = st.mark;
  const patch = mark === 'eyepatch';
  const seed = c.o.seed;
  // generic per-name variety (never per-name tables): lash count, lid weight, highlight shape, eye height
  const lashN = st.gender === 'female' ? 2 + (seed >>> 11) % 2 : st.gender === 'male' ? 0 : (seed >>> 11) % 4;               // 0..3 little lashes at the outer corner
  const lidW = 0.42 + ((seed >>> 13) % 3) * 0.08; // upper lash line weight
  const hiStyle = (seed >>> 15) % 3;              // 0 oval + dot, 1 two ovals, 2 oval + sparkle
  const tallK = 1 + (((seed >>> 17) % 5) - 2) * 0.035;
  const lowerLash = (seed >>> 19) % 2 === 0;
  const INK = kit.mats[id.ink]!.ramp[0], WHITE: RGB = [255, 255, 255];
  const irisRp = kit.mats[glowEyes ? id.irisGlow : id.iris]!.ramp, irisBase = irisRp[2];
  const skinRp = kit.mats[id.skin]!.ramp;

  // ---- skin: warm cheeks, nose and chin, soft socket shade under the brows, a lit nose bridge
  const blush = kit.mats[id.blush]!.ramp[3];
  if (mark === 'blush') {
    r.ellipse(x - 0.2, y + 5.0, 1.7, 1.2, id.blushHot, { g, line: -1 });
    r.ellipse(x + 7.0, y + 4.9, 0.9, 1.1, id.blushHot, { g, line: -1, keep: (lx) => lx < x + 7.9 });
  } else {
    const hot = hurt || happy ? 0.72 : 0.52;
    r.glazeEllipse(x - 0.2, y + 5.1, 2.5, 1.35, blush, hot, [g]);
    r.glazeEllipse(x + 7.1, y + 5.0, 1.5, 1.1, blush, hot * 0.85, [g]);
    if ((hurt || happy) && !c.st.bodyTint) for (const dx of [-0.9, 0, 0.9]) r.stroke(x - 0.1 + dx, y + 4.95, x - 0.45 + dx, y + 5.55, 0.12, 0.08, kit.flesh, 0.3, { clip: id.skin });
  }
  r.glazeEllipse(x + 4.2, y + 4.2, 1.1, 0.8, kit.flesh, 0.2, [g]);
  r.glazeEllipse(x + 3.6, y - 0.4, 5.6, 1.7, skinRp[1], 0.3, [g]);
  r.dab(x + 4.35, y + 3.2, 0.3, 0.85, skinRp[4], 0.45, { soft: 0.8, clip: id.skin });

  /** chain of overlay strokes along an arc (degrees, 0 = +x, 90 = down) */
  const curve = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w0: number, w1: number, col: RGB, al = 1, bulge = 0) => {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, p = rad(a0 + (a1 - a0) * t0), q = rad(a0 + (a1 - a0) * t1);
      const wd = (t: number) => w0 + (w1 - w0) * t + bulge * Math.sin(t * Math.PI);
      r.stroke(cx + Math.cos(p) * rx, cy + Math.sin(p) * ry, cx + Math.cos(q) * rx, cy + Math.sin(q) * ry, wd(t0), wd(t1), col, al, { clip: undefined });
    }
  };

  const eye = (cx: number, cy: number, near: boolean) => {
    const sc = near ? 1 : 0.82;
    const rx = (es === 4 ? 1.9 : es === 3 ? 1.86 : 1.72) * sc;
    const ry = (es === 3 ? 2.95 : es === 4 ? 1.9 : es === 2 ? 2.4 : es === 1 ? 2.9 : 2.7) * tallK * (near ? 1 : 0.97) * (surprised ? 1.06 : 1);
    const inner = near ? 1 : -1; // direction of the nose-side corner
    const outer = -inner;
    switch (pose.eyes) {
      case 'closed': {
        if (happy) curve(cx, cy + 1.1, rx * 1.12, 1.5, 200, 340, 0.2, 0.2, INK, 1, 0.2);
        else {
          // a relaxed blink: the lid comes down, lashes rest on the cheek
          r.glazeEllipse(cx, cy + 0.2, rx * 1.1, ry * 0.7, skinRp[1], 0.32, [g]);
          curve(cx, cy + 0.5, rx * 1.1, 0.95, 165, 15, 0.18, 0.18, INK, 1, 0.2);
          for (const k of [0.45, 0.8]) r.stroke(cx + outer * rx * k, cy + 1.35 - k * 0.4, cx + outer * (rx * k + 0.45), cy + 2.0 - k * 0.5, 0.16, 0.05, INK, 1);
        }
        r.stroke(cx + outer * rx * 1.05, cy + (happy ? 0.65 : 0.7), cx + outer * (rx + 0.8), cy + 0.25, 0.28, 0.06, INK, 1);
        return;
      }
      case 'dead': {
        r.stroke(cx - 1.15, cy - 1.1, cx + 1.15, cy + 1.2, 0.3, 0.3, INK, 1);
        r.stroke(cx - 1.15, cy + 1.2, cx + 1.15, cy - 1.1, 0.3, 0.3, INK, 1);
        return;
      }
      case 'wince': {
        // squeezed shut, with pinch lines and a tear at the near corner
        const d = near ? 1 : -1;
        r.glazeEllipse(cx, cy, rx * 1.25, 1.9, skinRp[1], 0.5, [g]);
        r.stroke(cx - d * 1.35, cy - 1.15, cx + d * 0.95, cy + 0.1, 0.4, 0.3, INK, 1);
        r.stroke(cx + d * 0.95, cy + 0.1, cx - d * 1.35, cy + 1.2, 0.3, 0.36, INK, 1);
        r.stroke(cx + d * 1.55, cy - 0.7, cx + d * 1.75, cy + 0.6, 0.14, 0.06, skinRp[0], 0.5);
        if (near) { r.dab(cx - 1.75, cy + 1.7, 0.42, 0.58, [150, 214, 255], 0.95); r.dab(cx - 1.88, cy + 1.5, 0.14, 0.2, WHITE, 1); }
        return;
      }
    }
    const half = pose.eyes === 'half';
    const focus = pose.eyes === 'focus' || es === 4;
    const fierce = st.brows === 'angled' || st.brows === 'sharp' ? 0.14 : 0;
    // upper lid line: a straight-ish slanted line for focused / sleepy eyes, else the eye's own top arc
    const lidTop = half ? cy - ry * 0.05 : focus ? cy - ry * 0.55 : es === 2 ? cy - ry * 0.7 : cy - ry * 1.1;
    const slope = half ? -0.06 : focus ? 0.26 : fierce;
    const lidAt = (lx: number) => lidTop + ((lx - cx) * inner) * slope;
    const keep = (lx: number, ly: number) => ly > lidAt(lx);
    r.ellipse(cx, cy, rx, ry, id.eyeWhite, { ...L, level: 4, keep });
    // everything inside the eye is overlay paint: it layers cleanly at any size
    const E = { clip: id.eyeWhite };
    r.dab(cx, cy - ry * 0.45, rx * 1.25, ry * 0.95, [146, 152, 196], 0.5, { ...E, soft: 0.8 }); // the ball turns away under the lid
    const small = surprised ? 0.88 : 1;
    const ix = cx + rx * 0.14 * (near ? 1 : 0.6), iy = cy + ry * 0.04;
    const irx = rx * 0.82 * small, iry = ry * 0.93 * small;
    r.dab(ix, iy, irx, iry, mix(irisRp[0], irisRp[1], 0.35), 1, E);                                   // limbal ring
    r.dab(ix, iy + iry * 0.06, irx * 0.84, iry * 0.86, mix(irisRp[1], irisBase, 0.45), 1, E);
    r.dab(ix, iy + iry * 0.52, irx * 0.84, iry * 0.62, irisBase, 1, { ...E, soft: 0.6 });             // light pools at the bottom
    r.dab(ix, iy + iry * 0.66, irx * 0.62, iry * 0.34, irisRp[4], glowEyes ? 1 : 0.85, { ...E, soft: 0.7 });
    // fibres
    for (const a of [40, 68, 112, 140]) r.stroke(ix + Math.cos(rad(a)) * irx * 0.42, iy + Math.sin(rad(a)) * iry * 0.46, ix + Math.cos(rad(a)) * irx * 0.78, iy + Math.sin(rad(a)) * iry * 0.8, 0.09, 0.05, irisRp[1], 0.4, E);
    // pupil: slit for feral / beast looks, round otherwise
    const slit = st.stance === 'feral' || app.headwear === 'ears' && (st.headVariant === 'cat' || st.headVariant === 'fox');
    const dark = mix(irisRp[0], [10, 6, 20], 0.6);
    if (slit) r.dab(ix + 0.04, iy - iry * 0.02, irx * 0.2, iry * 0.72, dark, 1, E);
    else r.dab(ix + 0.05, iy - iry * 0.08, irx * 0.44 * small, iry * 0.46 * small, dark, 1, E);
    // shadow of the upper lid across iris and white
    r.dab(cx, (half || focus ? lidAt(cx) : cy - ry) + ry * 0.02, rx * 1.35, ry * 0.5, dark, 0.62, { ...E, soft: 0.75 });
    // catchlights: sky window, a soft bounce opposite, and a pin light
    if (!half) {
      const top = focus ? 0.1 : 0;
      r.dab(ix - irx * 0.36, iy - iry * (0.36 - top), 0.6 * sc, 0.78 * sc * (focus ? 0.75 : 1), WHITE, 1, { ...E, rot: 14 });
      if (hiStyle === 1) r.dab(ix + irx * 0.4, iy - iry * 0.02, 0.32 * sc, 0.42 * sc, WHITE, 0.95, E);
      else r.dab(ix + irx * 0.42, iy + iry * 0.48, 0.3 * sc, 0.3 * sc, WHITE, 0.95, E);
      if (hiStyle === 2) r.dab(ix - irx * 0.3, iy + iry * 0.42, 0.18 * sc, 0.18 * sc, WHITE, 0.8, E);
      if (happy || pose.mouth === 'smile') r.dab(ix, iy + iry * 0.72, irx * 0.4, 0.2, WHITE, 0.7, { ...E, soft: 0.6 });
    } else r.dab(ix - irx * 0.3, iy + iry * 0.3, 0.34 * sc, 0.3 * sc, WHITE, 0.85, E);
    if (glowEyes) r.glazeEllipse(cx, cy + ry * 0.2, rx * 1.9, ry * 1.35, irisRp[3], 0.16, [g]);
    // crease of the upper lid
    if (!focus && !half) curve(cx, cy, rx * 1.12, ry * 1.32, outer < 0 ? 215 : 235, outer < 0 ? 305 : 325, 0.06, 0.06, skinRp[0], 0.4, 0.05);
    // upper lash line: heavy, thicker toward the outer corner, with a winged flick
    const lw = lidW * (near ? 1 : 0.88);
    if (focus || half || fierce) {
      const xa = cx - rx * 1.1, xb = cx + rx * 1.1;
      const wa = inner < 0 ? lw * 1.15 : lw * 0.6, wb = inner < 0 ? lw * 0.6 : lw * 1.15;
      r.stroke(xa, lidAt(xa) + 0.05, xb, lidAt(xb) + 0.05, inner < 0 ? wb : wa, inner < 0 ? wa : wb, INK, 1);
    } else {
      const a0 = outer < 0 ? 175 : 205, a1 = outer < 0 ? 335 : 365;
      const top = es === 2 ? 0.86 : 1.0;
      curve(cx, cy + ry * (1 - top) * 0.5, rx * 1.08, ry * top * 1.02, a0, a1, outer < 0 ? lw * 1.1 : lw * 0.4, outer < 0 ? lw * 0.4 : lw * 1.1, INK, 1, lw * 0.12);
    }
    const ox = cx + outer * rx * 1.05;
    const oy = (focus || half || fierce) ? lidAt(ox) : es === 2 ? cy - ry * 0.35 : cy - ry * 0.45;
    r.stroke(ox, oy + 0.1, ox + outer * 0.85, oy - 0.55, lw, 0.08, INK, 1);
    for (let i = 0; i < lashN; i++) {
      const t = i / 3;
      const bx = ox - outer * (0.25 + t * 0.6), byy = oy - 0.25 - t * 0.5;
      r.stroke(bx, byy, bx + outer * 0.6, byy - 0.65, 0.16, 0.05, INK, 1);
    }
    // lower lid: a short soft line at the outer corner, and a damp glint above it
    if (lowerLash || es === 3 || es === 1) curve(cx, cy, rx * 0.98, ry * 1.0, outer > 0 ? 12 : 118, outer > 0 ? 62 : 168, 0.13, 0.08, mix(INK, skinRp[0], 0.3), 0.9);
  };
  const ey = y + FACE.eyeN[1];
  eye(x + FACE.eyeN[0], ey, true);
  if (!patch) eye(x + FACE.eyeF[0], y + FACE.eyeF[1], false);

  // ---- brows (thickness, angle and arch by style; hair colour; they act out the eye state)
  const browC = kit.mats[id.hairDark]!.ramp;
  const BR = mix(browC[0], browC[1], 0.4);
  const worried = pose.eyes === 'wince' || pose.eyes === 'dead';
  const by = (worried ? y - 0.7 : angry ? y - 0.85 : surprised ? y - 2.15 : happy ? y - 1.9 : pose.eyes === 'half' ? y - 1.2 : y - 1.55) - (es === 3 ? 0.25 : 0);
  const B = st.brows;
  const tiltK = worried ? -0.75 : angry ? 0.7 : surprised ? -0.3 : B === 'angled' ? 0.55 : B === 'sharp' ? 0.25 : B === 'soft' ? -0.25 : -0.15;
  const wK = B === 'thick' ? 1.38 : B === 'thin' ? 0.55 : B === 'soft' ? 0.85 : 1;
  const brow = (xa: number, xb: number, inner: 'a' | 'b', near: boolean) => {
    // inner end is the nose side; tilt pulls the inner end down (angry) or up (soft, worried)
    const ya = by + (inner === 'a' ? tiltK : -0.15), yb = by + (inner === 'b' ? tiltK : -0.1);
    const k = near ? 1 : 0.9;
    const w0 = (inner === 'a' ? 0.36 : 0.14) * wK * k, w1 = (inner === 'b' ? 0.36 : 0.14) * wK * k;
    const px = B === 'sharp' ? (inner === 'a' ? xa + (xb - xa) * 0.62 : xa + (xb - xa) * 0.38) : (xa + xb) / 2;
    const arch = B === 'thin' ? 0.45 : B === 'soft' ? 0.3 : B === 'sharp' ? 0.4 : 0.14;
    const py = (ya + yb) / 2 - arch * (angry ? 0.5 : 1), wm = 0.31 * wK * k;
    r.stroke(xa, ya, px, py, w0, wm, BR, 1);
    r.stroke(px, py, xb, yb, wm, w1, BR, 1);
  };
  brow(x - 0.7, x + 2.3, 'b', true);
  brow(x + 5.0, x + 7.2, 'a', false);
  // knitted brow
  if (pose.eyes === 'focus') for (const dx of [-0.32, 0.36]) r.stroke(x + 3.75 + dx, y - 0.7, x + 3.75 + dx * 0.8, y + 0.15, 0.1, 0.05, skinRp[0], 0.45, { clip: id.skin });

  // ---- marks (placed for the chibi face: eyes at FACE.eyeN / eyeF, cheeks just below them)
  const ink = id.ink;
  const cy = y + 5.0; // cheek line
  switch (mark) {
    case 'scar': // a diagonal slash across the near eye and cheek
      r.capsule(x - 1.2, y - 0.6, x + 2.2, y + 5.4, 0.38, 0.2, id.skinDark, { ...L, level: 2 });
      r.capsule(x - 1.1, y - 0.4, x + 2.1, y + 5.2, 0.15, 0.08, id.scar, { ...L, level: 3.5 });
      for (const t of [0.3, 0.62]) { const px = x - 1.2 + 3.4 * t, py = y - 0.6 + 6 * t; r.capsule(px - 0.65, py + 0.3, px + 0.65, py - 0.3, 0.1, 0.1, id.skinDark, { ...L, level: 1 }); }
      break;
    case 'whiskers':
      for (let i = 0; i < 3; i++) {
        r.capsule(x - 2.0, cy - 0.4 + i * 0.75, x + 0.5, cy + i * 0.55, 0.1, 0.17, ink, { ...L, level: 0.5 });
        r.capsule(x + 7.3, cy - 0.2 + i * 0.6, x + 8.6, cy - 0.5 + i * 0.75, 0.15, 0.08, ink, { ...L, level: 0.5, keep: (lx) => lx < x + 8.6 });
      }
      break;
    case 'freckles':
      for (const [fx, fy] of [[-0.9, -0.2], [0, 0.3], [1.0, -0.1], [-0.4, 0.8], [6.6, -0.1], [7.3, 0.4], [6.1, 0.5]] as const) r.ellipse(x + fx, cy + fy, 0.21, 0.19, id.skinDark, { ...L, level: 1 });
      break;
    case 'tattoo': // a curling line under the near eye + a dot
      arc(r, x + 0.5, cy - 0.3, 1.8, 1.3, 160, 330, 0.12, 0.26, id.tattoo, 2, g);
      r.ellipse(x - 1.3, cy - 0.3, 0.32, 0.32, id.tattoo, { ...L, level: 2 });
      r.capsule(x + 2.4, cy - 1.0, x + 2.7, cy + 1.0, 0.22, 0.06, id.tattoo, { ...L, level: 2 });
      break;
    case 'stripes': // beast stripes on cheeks
      for (const k of [0, 1]) {
        r.capsule(x - 2.2, cy - 0.6 + k * 1.2, x + 0.4, cy - 0.2 + k * 1.0, 0.34, 0.06, ink, { ...L, level: 1 });
        r.capsule(x + 8.7, cy - 0.6 + k * 1.2, x + 7.2, cy - 0.3 + k * 1.0, 0.3, 0.06, ink, { ...L, level: 1, keep: (lx) => lx < x + 8.6 });
      }
      break;
    case 'gem': // forehead gem between the brows
      r.poly([x + 3.7, y - 1.6, x + 4.35, y - 0.75, x + 3.7, y + 0.2, x + 3.05, y - 0.75], id.gemE, { g, line: 0 });
      r.px(x + 3.35, y - 1.15, id.white, 4, { g, r: 0.18 });
      break;
    case 'eyepatch': {
      // black patch over the far eye with a strap across the forehead
      r.ellipse(x + 6.5, y + 2.3, 2.1, 2.5, ink, { g, line: 0 });
      r.ellipse(x + 6.0, y + 1.5, 0.6, 0.45, ink, { g, line: -1, level: 2 });
      r.capsule(x + 5.4, y + 0.2, x - 6, y - 4.2, 0.26, 0.26, ink, { ...L, level: 0.5 });
      break;
    }
  }

  // ---- facial hair (follows the round chibi jaw; the mouth stays clear)
  const fh = st.facialHair;
  const beard = id.beard;
  if (fh === 'stubble') {
    const hc = kit.mats[id.hair]!.ramp[1];
    r.glazeEllipse(x + 3.8, y + 7.0, 3.8, 1.6, hc, 0.24, [g]);
    r.glazeEllipse(x - 0.8, y + 5.6, 1.4, 1.9, hc, 0.16, [g]);
  }
  if (fh === 'full') {
    const keepJaw = (lx: number, ly: number) => {
      const X = lx - x, Y = ly - y;
      return Y > 5.0 + 1.9 * Math.exp(-(((X - FACE.mouth[0]) / 1.9) ** 2)) + Math.max(0, -X - 1.8) * 1.2;
    };
    r.ellipse(x + 2.6, y + 4.2, 6.4, 4.9, beard, { g: c.G.hair, clip: id.skin, line: -1, keep: keepJaw });
    r.ellipse(x + 4.0, y + 8.3, 2.6, 1.7, beard, { g: c.G.hair, line: 0, keep: (_lx, ly) => ly > y + 7.4 });
    r.capsule(x + 2.9, y + 8.5, x + 5.0, y + 8.1, 0.16, 0.1, beard, { clip: beard, line: -1, level: 1 });
    r.capsule(x - 2.2, y + 0.4, x - 1.6, y + 5.4, 0.7, 0.7, beard, { g: c.G.hair, clip: id.skin, line: -1 }); // sideburn
  }
  if (fh === 'goatee') {
    const gx = x + FACE.mouth[0];
    r.poly([gx - 1.0, y + 6.7, gx + 1.0, y + 6.7, gx + 0.6, y + 9.0, gx - 0.1, y + 9.9, gx - 0.7, y + 8.9], beard, { g: c.G.hair, line: 0 });
  }
  if (fh === 'mustache' || fh === 'full' || fh === 'goatee' && seed % 2 === 0) {
    const mx0 = x + FACE.mouth[0], my0 = y + FACE.mouth[1] - 0.65;
    r.capsule(mx0 - 0.1, my0 - 0.05, mx0 - 1.5, my0 + 0.55, 0.36, 0.12, beard, { g: c.G.hair, line: -1 });
    r.capsule(mx0 + 0.1, my0 - 0.05, mx0 + 1.5, my0 + 0.5, 0.33, 0.11, beard, { g: c.G.hair, line: -1 });
  }

  // ---- mouth (default expression varies per name)
  const mx = x + FACE.mouth[0], my = y + FACE.mouth[1];
  const idleMouth = (['n', 'n', 'smirk', 'flat', 'cat'] as const)[(seed >>> 7) % 5];
  const mood = pose.mouth === 'n' ? (st.stance === 'swagger' ? 'smirk' : st.stance === 'feral' ? 'fang' : idleMouth) : pose.mouth;
  const MOUTH = kit.mats[id.mouth]!.ramp[0];
  /** open mouth: dark depth, tongue catching light, upper teeth, a warm lower lip */
  const mouthHole = (cx: number, cy: number, rx: number, ry: number, top: number, fangs: boolean) => {
    const E = { clip: id.mouth };
    r.ellipse(cx, cy, rx, ry, id.mouth, { ...L, level: 0, keep: (_lx, ly) => ly > top });
    r.dab(cx + 0.05, cy + ry * 0.78, rx * 0.78, ry * 0.5, [226, 92, 104], 1, E);
    r.dab(cx - rx * 0.15, cy + ry * 0.6, rx * 0.35, ry * 0.16, [255, 170, 170], 0.8, { ...E, soft: 0.6 });
    r.dab(cx, top, rx * 0.86, ry * (fangs ? 0.24 : 0.2), [252, 248, 242], 1, E);
    if (fangs) for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) r.dab(cx + sd * rx * 0.56, top + 0.15 + i * 0.2, 0.25 - i * 0.06, 0.2, [252, 248, 242], 1, E);
    r.stroke(cx - rx * 0.4, cy + ry + 0.32, cx + rx * 0.4, cy + ry + 0.32, 0.14, 0.12, kit.flesh, 0.45, { clip: id.skin, soft: 0.6 });
  };
  switch (mood) {
    case 'open':
      mouthHole(mx, my + 0.2, 0.95, 0.95, my - 0.55, false);
      break;
    case 'roar':
      mouthHole(mx, my + 0.5, 1.45, 1.55, my - 0.75, true);
      break;
    case 'grit':
      r.ellipse(mx, my, 1.35, 0.72, id.mouth, { ...L, level: 0 });
      r.dab(mx, my - 0.02, 1.12, 0.5, [250, 246, 240], 1, { clip: id.mouth });
      r.stroke(mx - 1.1, my + 0.02, mx + 1.1, my + 0.02, 0.07, 0.07, MOUTH, 0.75, { clip: id.mouth });
      for (const dx of [-0.6, -0.05, 0.5]) r.stroke(mx + dx, my - 0.5, mx + dx, my + 0.5, 0.06, 0.06, MOUTH, 0.45, { clip: id.mouth });
      r.stroke(mx - 1.45, my - 0.4, mx - 1.65, my + 0.35, 0.1, 0.05, skinRp[0], 0.6);
      break;
    case 'smile':
      mouthHole(mx, my - 0.3, 1.1, 1.1, my - 0.3, false);
      r.stroke(mx - 1.1, my - 0.32, mx - 1.4, my - 0.58, 0.13, 0.05, MOUTH, 0.9);
      r.stroke(mx + 1.1, my - 0.32, mx + 1.4, my - 0.58, 0.13, 0.05, MOUTH, 0.9);
      break;
    case 'smirk': // lopsided grin
      r.capsule(mx - 0.8, my - 0.05, mx + 0.4, my + 0.15, 0.13, 0.15, id.mouth, { ...L, level: 0.3 });
      r.capsule(mx + 0.4, my + 0.15, mx + 1.1, my - 0.45, 0.15, 0.1, id.mouth, { ...L, level: 0.3 });
      break;
    case 'flat':
      r.capsule(mx - 0.6, my - 0.05, mx + 0.6, my - 0.05, 0.13, 0.13, id.mouth, { ...L, level: 0.3 });
      break;
    case 'cat': // ω mouth
      arc(r, mx - 0.4, my - 0.45, 0.42, 0.45, 20, 160, 0.12, 0.12, id.mouth, 0.3, g);
      arc(r, mx + 0.4, my - 0.45, 0.42, 0.45, 20, 160, 0.12, 0.12, id.mouth, 0.3, g);
      break;
    case 'fang':
      arc(r, mx, my - 0.55, 0.7, 0.55, 30, 150, 0.14, 0.14, id.mouth, 0.3, g);
      r.poly([mx + 0.2, my - 0.05, mx + 0.65, my - 0.1, mx + 0.45, my + 0.6], id.white, { ...L, level: 3.5 });
      break;
    default:
      arc(r, mx, my - 0.55, 0.62, 0.55, 30, 150, 0.14, 0.14, id.mouth, 0.3, g);
  }
  // tiny nose: a short shaded tick between the eyes (button or pointed, per name)
  if ((seed >>> 3) % 3 === 0) r.capsule(x + 4.3, y + 3.9, x + 4.0, y + 4.4, 0.16, 0.1, id.skinDark, { ...L, level: 1 });
  else r.ellipse(x + 4.15, y + 4.25, 0.22, 0.16, id.skinDark, { ...L, level: 1 });
}
