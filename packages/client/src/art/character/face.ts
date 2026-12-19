// ---------------------------------------------------------------------------
// Face: hi-res anime eyes (iris colour from style.eyeColor), five brow shapes,
// marks (scar, whiskers, freckles, tattoo, stripes, gem, blush, eyepatch),
// facial hair and a small expressive mouth. 3/4 view facing right: the near
// eye (x+0.5) is larger, the far eye (x+5.5) slightly foreshortened.
// ---------------------------------------------------------------------------
import { Ctx, arc } from './ctx';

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
  const iris = glowEyes ? id.irisGlow : id.iris;
  const angry = pose.eyes === 'focus' || pose.eyes === 'wince';
  const g = c.G.head;
  const L = { line: -1, g };
  const mark = st.mark;
  const patch = mark === 'eyepatch';
  const seed = c.o.seed;
  // generic per-name variety (never per-name tables): lash count, lid weight, highlight shape, eye height
  const lashN = (seed >>> 11) % 4;               // 0..3 little lashes at the outer corner
  const lidW = 0.42 + ((seed >>> 13) % 3) * 0.08; // upper lash line weight
  const hiStyle = (seed >>> 15) % 3;              // 0 oval + dot, 1 two ovals, 2 oval + sparkle
  const tallK = 1 + (((seed >>> 17) % 5) - 2) * 0.035;
  const lowerLash = (seed >>> 19) % 2 === 0;

  // ---- cheeks
  const blush = kit.mats[id.blush]!.ramp[3];
  if (mark === 'blush') {
    r.ellipse(x - 0.2, y + 5.0, 1.7, 1.2, id.blushHot, { g, line: -1 });
    r.ellipse(x + 7.0, y + 4.9, 0.9, 1.1, id.blushHot, { g, line: -1, keep: (lx) => lx < x + 7.9 });
  } else {
    r.glazeEllipse(x - 0.1, y + 5.0, 2.0, 1.0, blush, 0.55, [g]);
    r.glazeEllipse(x + 7.0, y + 4.9, 1.1, 0.8, blush, 0.45, [g]);
  }

  const eye = (cx: number, cy: number, near: boolean) => {
    const sc = near ? 1 : 0.82;
    const rx = (es === 4 ? 1.9 : es === 3 ? 1.86 : 1.72) * sc;
    const ry = (es === 3 ? 2.95 : es === 4 ? 1.9 : es === 2 ? 2.4 : es === 1 ? 2.9 : 2.7) * tallK * (near ? 1 : 0.97);
    const inner = near ? 1 : -1; // direction of the nose-side corner
    const outer = -inner;
    switch (pose.eyes) {
      case 'closed': {
        // a soft happy arc with a lash flick
        arc(r, cx, cy + 1.0, rx * 1.1, 1.1, 200, 340, 0.36, 0.36, id.ink, 0, g);
        r.capsule(cx + outer * rx * 1.05, cy + 0.65, cx + outer * (rx + 0.75), cy + 0.2, 0.3, 0.08, id.ink, { ...L, level: 0 });
        return;
      }
      case 'dead':
        r.line(cx - 1.1, cy - 1.1, cx + 1.1, cy + 1.1, id.ink, 0, { w: 0.6, g });
        r.line(cx - 1.1, cy + 1.1, cx + 1.1, cy - 1.1, id.ink, 0, { w: 0.6, g });
        return;
      case 'wince': {
        const d = near ? 1 : -1;
        r.capsule(cx - d * 1.2, cy - 1.1, cx + d * 0.9, cy + 0.05, 0.38, 0.3, id.ink, { ...L, level: 0 });
        r.capsule(cx + d * 0.9, cy + 0.05, cx - d * 1.2, cy + 1.1, 0.3, 0.38, id.ink, { ...L, level: 0 });
        return;
      }
    }
    const half = pose.eyes === 'half';
    const focus = pose.eyes === 'focus' || es === 4;
    const fierce = st.brows === 'angled' || st.brows === 'sharp' ? 0.14 : 0;
    // upper lid line: a straight-ish slanted line for focused / sleepy eyes, else the eye's own top arc
    const lidTop = half ? cy - ry * 0.05 : focus ? cy - ry * 0.55 : es === 2 ? cy - ry * 0.7 : cy - ry * 1.1;
    const slope = focus ? 0.26 : fierce;
    const lidAt = (lx: number) => lidTop + ((lx - cx) * inner) * slope;
    const keep = (lx: number, ly: number) => ly > lidAt(lx);
    // eye white (pure, flat)
    r.ellipse(cx, cy, rx, ry, id.eyeWhite, { ...L, level: 4, keep });
    // big iris filling most of the eye: dark top -> bright bottom (hard cel bands)
    const ix = cx + rx * 0.14 * (near ? 1 : 0.6), iy = cy + ry * 0.04;
    const irx = rx * 0.8, iry = ry * 0.92;
    r.ellipse(ix, iy, irx, iry, iris, { ...L, level: 1.0, clip: id.eyeWhite });
    r.ellipse(ix, iy + iry * 0.3, irx * 0.92, iry * 0.68, iris, { ...L, level: 2, clip: iris });
    r.ellipse(ix, iy + iry * 0.62, irx * 0.7, iry * 0.36, iris, { ...L, level: 3.1, clip: iris });
    // pupil: slit for feral / beast looks, round otherwise
    const slit = st.stance === 'feral' || app.headwear === 'ears' && (st.headVariant === 'cat' || st.headVariant === 'fox');
    if (slit) r.ellipse(ix + 0.04, iy - iry * 0.05, irx * 0.2, iry * 0.72, iris, { ...L, level: 0, clip: iris });
    else r.ellipse(ix + 0.05, iy - iry * 0.12, irx * 0.48, iry * 0.5, iris, { ...L, level: 0.15, clip: iris });
    // dark iris rim
    arc(r, ix, iy, irx * 0.97, iry * 0.97, 0, 360, 0.16, 0.16, iris, 0.3, g, { clip: iris });
    // lid shadow over the top of the eye
    for (const cm of [id.eyeWhite, iris]) r.ellipse(cx, lidAt(cx) - ry * 0.15, rx * 1.4, ry * 0.42, cm, { ...L, level: cm === iris ? 0.3 : 2.2, clip: cm, keep });
    // highlights
    if (!half) {
      const hx0 = ix - irx * 0.34, hy0 = iy - iry * 0.32;
      r.ellipse(hx0, hy0, 0.62 * sc, 0.8 * sc, id.eyeWhite, { ...L, level: 4, keep });
      if (hiStyle === 1) r.ellipse(ix + irx * 0.38, iy - iry * 0.05, 0.36 * sc, 0.46 * sc, id.eyeWhite, { ...L, level: 4, keep });
      else r.ellipse(ix + irx * 0.4, iy + iry * 0.5, 0.3 * sc, 0.3 * sc, id.eyeWhite, { ...L, level: 4, keep });
      if (hiStyle === 2 && es === 3) {
        const sx = ix + irx * 0.3, sy = iy + iry * 0.28;
        r.capsule(sx - 0.32 * sc, sy, sx + 0.32 * sc, sy, 0.07, 0.07, id.eyeWhite, { ...L, level: 4 });
        r.capsule(sx, sy - 0.32 * sc, sx, sy + 0.32 * sc, 0.07, 0.07, id.eyeWhite, { ...L, level: 4 });
      }
    }
    // upper lash line: heavy, thicker toward the outer corner, with a winged flick
    const lw = lidW * (near ? 1 : 0.88);
    if (focus || half || fierce) {
      const xa = cx - rx * 1.1, xb = cx + rx * 1.1;
      const wa = inner < 0 ? lw * 1.15 : lw * 0.6, wb = inner < 0 ? lw * 0.6 : lw * 1.15;
      r.capsule(xa, lidAt(xa) + 0.05, xb, lidAt(xb) + 0.05, wa, wb, id.ink, { ...L, level: 0 });
    } else {
      const a0 = outer < 0 ? 175 : 205, a1 = outer < 0 ? 335 : 365;
      const top = es === 2 ? 0.86 : 1.0;
      arc(r, cx, cy + ry * (1 - top) * 0.5, rx * 1.08, ry * top * 1.02, a0, a1, outer < 0 ? lw * 1.15 : lw * 0.55, outer < 0 ? lw * 0.55 : lw * 1.15, id.ink, 0, g);
    }
    const ox = cx + outer * rx * 1.05;
    const oy = (focus || half || fierce) ? lidAt(ox) : es === 2 ? cy - ry * 0.35 : cy - ry * 0.45;
    r.capsule(ox, oy + 0.1, ox + outer * 0.85, oy - 0.55, lw, 0.08, id.ink, { ...L, level: 0 });
    for (let i = 0; i < lashN; i++) {
      const t = i / 3;
      const bx = ox - outer * (0.25 + t * 0.6), byy = oy - 0.25 - t * 0.5;
      r.capsule(bx, byy, bx + outer * 0.6, byy - 0.65, 0.16, 0.05, id.ink, { ...L, level: 0 });
    }
    // lower lid: a short soft line at the outer corner
    if (lowerLash || es === 3 || es === 1) arc(r, cx, cy, rx * 0.96, ry * 0.98, outer > 0 ? 15 : 120, outer > 0 ? 60 : 165, 0.14, 0.1, id.ink, 0, g);
  };
  const ey = y + FACE.eyeN[1];
  eye(x + FACE.eyeN[0], ey, true);
  if (!patch) eye(x + FACE.eyeF[0], y + FACE.eyeF[1], false);

  // ---- brows (thickness, angle and arch by style; hair colour)
  const browM = id.hairDark;
  const by = (angry ? y - 0.9 : y - 1.55) - (es === 3 ? 0.25 : 0);
  const B = st.brows;
  const tiltK = angry ? 0.6 : B === 'angled' ? 0.55 : B === 'sharp' ? 0.25 : B === 'soft' ? -0.25 : -0.15;
  const wK = B === 'thick' ? 1.38 : B === 'thin' ? 0.55 : B === 'soft' ? 0.85 : 1;
  const brow = (xa: number, xb: number, inner: 'a' | 'b', near: boolean) => {
    // inner end is the nose side; tilt pulls the inner end down (angry) or up (soft)
    const ya = by + (inner === 'a' ? tiltK : -0.15), yb = by + (inner === 'b' ? tiltK : -0.1);
    const w0 = (inner === 'a' ? 0.32 : 0.22) * wK * (near ? 1 : 0.9), w1 = (inner === 'b' ? 0.32 : 0.22) * wK * (near ? 1 : 0.9);
    if (B === 'soft' || B === 'thin') {
      // arched
      const mx = (xa + xb) / 2, my = Math.min(ya, yb) - (B === 'thin' ? 0.45 : 0.3);
      r.capsule(xa, ya, mx, my, w0, (w0 + w1) / 2, browM, { ...L, level: 0.6 });
      r.capsule(mx, my, xb, yb, (w0 + w1) / 2, w1, browM, { ...L, level: 0.6 });
    } else if (B === 'sharp') {
      // a kinked, tapering brow with a peak toward the outside
      const kx = inner === 'a' ? xa + (xb - xa) * 0.62 : xa + (xb - xa) * 0.38, ky = by - 0.35;
      r.capsule(xa, ya, kx, ky, w0, 0.3 * wK, browM, { ...L, level: 0.6 });
      r.capsule(kx, ky, xb, yb + 0.25, 0.3 * wK, 0.08, browM, { ...L, level: 0.6 });
    } else {
      r.capsule(xa, ya, xb, yb, w0, w1, browM, { ...L, level: 0.6 });
    }
  };
  brow(x - 0.7, x + 2.3, 'b', true);
  brow(x + 5.0, x + 7.2, 'a', false);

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
  switch (mood) {
    case 'open':
      r.ellipse(mx, my + 0.15, 0.85, 0.8, id.mouth, { ...L, level: 0, keep: (_lx, ly) => ly > my - 0.45 });
      r.ellipse(mx + 0.1, my + 0.62, 0.55, 0.3, id.tongue, { ...L, level: 2, clip: id.mouth });
      break;
    case 'roar':
      r.ellipse(mx, my + 0.5, 1.25, 1.3, id.mouth, { ...L, level: 0, keep: (_lx, ly) => ly > my - 0.6 });
      r.ellipse(mx + 0.1, my + 1.2, 0.8, 0.45, id.tongue, { ...L, level: 2, clip: id.mouth });
      r.poly([mx - 0.9, my - 0.35, mx - 0.5, my - 0.35, mx - 0.7, my + 0.45], id.white, { ...L, level: 3.5 });
      r.poly([mx + 0.5, my - 0.35, mx + 0.9, my - 0.35, mx + 0.7, my + 0.45], id.white, { ...L, level: 3.5 });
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
