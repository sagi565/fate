// ---------------------------------------------------------------------------
// Face: hi-res anime eyes (iris colour from style.eyeColor), five brow shapes,
// marks (scar, whiskers, freckles, tattoo, stripes, gem, blush, eyepatch),
// facial hair and a small expressive mouth. 3/4 view facing right: the near
// eye (x+0.5) is larger, the far eye (x+5.5) slightly foreshortened.
// ---------------------------------------------------------------------------
import { Ctx, arc } from './ctx';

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

  // ---- cheeks
  const blush = kit.mats[id.blush]!.ramp[3];
  if (mark === 'blush') {
    // big round creature cheeks
    r.ellipse(x - 0.4, y + 4.2, 1.7, 1.45, id.blushHot, { g, line: -1 });
    r.ellipse(x + 7.1, y + 4.0, 0.9, 1.3, id.blushHot, { g, line: -1, keep: (lx) => lx < x + 7.9 });
  } else {
    r.glazeEllipse(x - 0.5, y + 4.3, 2.1, 1.1, blush, 0.5, [g]);
    r.glazeEllipse(x + 6.9, y + 4.1, 1.2, 0.9, blush, 0.4, [g]);
  }

  const eye = (cx: number, cy: number, near: boolean) => {
    const sc = near ? 1 : 0.84;
    const rx = (es === 4 ? 1.62 : 1.5) * sc;
    const ry = (es === 3 ? 2.45 : es === 4 ? 1.45 : es === 2 ? 1.95 : es === 1 ? 2.1 : 2.3) * (near ? 1 : 0.97);
    const inner = near ? 1 : -1; // direction of the nose-side corner
    const outer = -inner;
    switch (pose.eyes) {
      case 'closed':
        arc(r, cx, cy + 0.9, rx * 1.1, 1.0, 200, 340, 0.28, 0.3, id.ink, 0, g);
        r.capsule(cx + outer * rx * 1.02, cy + 0.6, cx + outer * (rx + 0.6), cy + 0.25, 0.24, 0.08, id.ink, { ...L, level: 0 });
        return;
      case 'dead':
        r.line(cx - 1, cy - 1, cx + 1, cy + 1, id.ink, 0, { w: 0.55, g });
        r.line(cx - 1, cy + 1, cx + 1, cy - 1, id.ink, 0, { w: 0.55, g });
        return;
      case 'wince': {
        const d = near ? 1 : -1;
        r.capsule(cx - d * 1.0, cy - 1.0, cx + d * 0.8, cy + 0.05, 0.32, 0.26, id.ink, { ...L, level: 0 });
        r.capsule(cx + d * 0.8, cy + 0.05, cx - d * 1.0, cy + 1.0, 0.26, 0.32, id.ink, { ...L, level: 0 });
        return;
      }
    }
    const half = pose.eyes === 'half';
    const focus = pose.eyes === 'focus' || es === 4;
    // sharp / angled brows pull the lid line down toward the nose (a fiercer look)
    const fierce = st.brows === 'angled' || st.brows === 'sharp' ? 0.12 : 0;
    const lidTop = half ? cy + 0.1 : focus ? cy - ry * 0.4 : es === 2 ? cy - ry * 0.78 : cy - ry * 0.92;
    const slope = focus ? 0.22 : fierce;
    const lidAt = (lx: number) => lidTop + ((lx - cx) * inner) * slope;
    const keep = (lx: number, ly: number) => ly > lidAt(lx);
    r.ellipse(cx, cy, rx, ry, id.eyeWhite, { ...L, level: 3.4, keep });
    const ix = cx + 0.18 * sc, iy = cy + 0.15;
    const irx = rx * 0.84, iry = ry * 0.88;
    r.ellipse(ix, iy, irx, iry, iris, { ...L, level: 1, clip: id.eyeWhite });
    r.ellipse(ix, iy + iry * 0.22, irx * 0.88, iry * 0.72, iris, { ...L, level: 2, clip: iris });
    r.ellipse(ix, iy + iry * 0.52, irx * 0.66, iry * 0.4, iris, { ...L, level: 3, clip: iris });
    // pupil: slit for feral / beast looks, round otherwise
    const slit = st.stance === 'feral' || app.headwear === 'ears' && (st.headVariant === 'cat' || st.headVariant === 'fox');
    if (slit) r.ellipse(ix + 0.04, iy, irx * 0.2, iry * 0.7, iris, { ...L, level: 0, clip: iris });
    else r.ellipse(ix + 0.04, iy - iry * 0.06, irx * 0.42, iry * 0.48, iris, { ...L, level: 0, clip: iris });
    // iris ring (darker rim) for depth
    arc(r, ix, iy, irx * 0.96, iry * 0.96, 0, 360, 0.12, 0.12, iris, 0.6, g, { clip: iris });
    for (const cm of [id.eyeWhite, iris]) r.ellipse(cx, lidAt(cx) - ry * 0.2, rx * 1.3, ry * 0.5, cm, { ...L, level: cm === iris ? 0.4 : 1.6, clip: cm, keep });
    if (!half) {
      r.ellipse(ix - irx * 0.36, iy - iry * 0.36, 0.52 * sc, 0.62 * sc, id.eyeWhite, { ...L, level: 4, keep });
      r.ellipse(ix + irx * 0.42, iy + iry * 0.46, 0.24 * sc, 0.24 * sc, id.eyeWhite, { ...L, level: 4, keep });
      if (es === 3) r.ellipse(ix + irx * 0.05, iy + iry * 0.06, 0.17, 0.17, id.eyeWhite, { ...L, level: 4 });
    }
    if (focus || half || fierce) {
      const xa = cx - rx * 1.08, xb = cx + rx * 1.08;
      const wa = inner < 0 ? 0.5 : 0.26, wb = inner < 0 ? 0.26 : 0.5;
      r.capsule(xa, lidAt(xa) + 0.05, xb, lidAt(xb) + 0.05, wa, wb, id.ink, { ...L, level: 0 });
    } else {
      const a0 = outer < 0 ? 188 : 200, a1 = outer < 0 ? 340 : 352;
      arc(r, cx, cy + 0.12, rx * 1.06, ry * 1.0, a0, a1, outer < 0 ? 0.5 : 0.24, outer < 0 ? 0.24 : 0.5, id.ink, 0, g);
    }
    if (es !== 4) {
      const ox = cx + outer * rx * 1.0, oy = (focus || half || fierce) ? lidAt(ox) : es === 2 ? lidAt(ox) + 0.2 : cy - ry * 0.42;
      r.capsule(ox, oy + 0.05, ox + outer * 0.7, oy - (es === 1 ? 0.75 : 0.45), 0.32, 0.08, id.ink, { ...L, level: 0 });
      // lashes for the big round eye style
      if (es === 3 || es === 0 && seed % 2 === 0) r.capsule(ox - outer * 0.2, oy + 0.4, ox + outer * 0.75, oy + 0.55, 0.2, 0.06, id.ink, { ...L, level: 0 });
    }
    arc(r, cx, cy, rx * 0.98, ry * 0.98, outer > 0 ? 20 : 120, outer > 0 ? 60 : 160, 0.13, 0.1, id.ink, 0, g);
  };
  const ey = y + 1.55;
  eye(x + 0.5, ey, true);
  if (!patch) eye(x + 5.5, ey - 0.05, false);

  // ---- brows (thickness, angle and arch by style; hair colour)
  const browM = id.hairDark;
  const by = (angry ? y - 1.15 : y - 1.75) - (es === 3 ? 0.25 : 0);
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
  brow(x - 0.9, x + 1.7, 'b', true);
  brow(x + 4.5, x + 6.6, 'a', false);

  // ---- marks
  const ink = id.ink;
  switch (mark) {
    case 'scar': // a diagonal slash across the near eye and cheek
      r.capsule(x - 1.4, y - 1.4, x + 1.8, y + 4.2, 0.36, 0.2, id.skinDark, { ...L, level: 2 });
      r.capsule(x - 1.3, y - 1.2, x + 1.7, y + 4.0, 0.14, 0.08, id.scar, { ...L, level: 3.5 });
      for (const t of [0.3, 0.62]) { const px = x - 1.4 + 3.2 * t, py = y - 1.4 + 5.6 * t; r.capsule(px - 0.6, py + 0.3, px + 0.6, py - 0.3, 0.09, 0.09, id.skinDark, { ...L, level: 1 }); }
      break;
    case 'whiskers':
      for (let i = 0; i < 3; i++) {
        r.capsule(x - 2.2, y + 3.4 + i * 0.75, x + 0.2, y + 3.7 + i * 0.55, 0.1, 0.16, ink, { ...L, level: 0.5 });
        r.capsule(x + 6.6, y + 3.6 + i * 0.6, x + 8.0, y + 3.3 + i * 0.75, 0.14, 0.08, ink, { ...L, level: 0.5, keep: (lx) => lx < x + 7.9 });
      }
      break;
    case 'freckles':
      for (const [fx, fy] of [[-1.2, 3.3], [-0.3, 3.8], [0.7, 3.4], [-0.8, 4.4], [5.9, 3.4], [6.6, 3.9], [5.4, 4.0]] as const) r.ellipse(x + fx, y + fy, 0.2, 0.18, id.skinDark, { ...L, level: 1 });
      break;
    case 'tattoo': // a curling line under the near eye + a dot
      arc(r, x + 0.2, y + 3.2, 1.8, 1.4, 160, 330, 0.12, 0.26, id.tattoo, 2, g);
      r.ellipse(x - 1.6, y + 3.2, 0.32, 0.32, id.tattoo, { ...L, level: 2 });
      r.capsule(x + 2.0, y + 2.2, x + 2.4, y + 4.2, 0.22, 0.06, id.tattoo, { ...L, level: 2 });
      break;
    case 'stripes': // beast stripes on cheeks + forehead
      for (const k of [0, 1]) {
        r.capsule(x - 2.4, y + 3.0 + k * 1.3, x + 0.2, y + 3.4 + k * 1.1, 0.34, 0.06, ink, { ...L, level: 1 });
        r.capsule(x + 8.0, y + 3.0 + k * 1.3, x + 6.5, y + 3.3 + k * 1.1, 0.3, 0.06, ink, { ...L, level: 1, keep: (lx) => lx < x + 7.9 });
      }
      break;
    case 'gem': // forehead gem (hidden by fringe? sits low on the brow centre)
      r.poly([x + 3.1, y - 1.6, x + 3.75, y - 0.75, x + 3.1, y + 0.2, x + 2.45, y - 0.75], id.gemE, { g, line: 0 });
      r.px(x + 2.75, y - 1.15, id.white, 4, { g, r: 0.18 });
      break;
    case 'eyepatch': {
      // black patch over the far eye with a strap across the forehead
      r.ellipse(x + 5.6, ey - 0.1, 1.9, 2.0, ink, { g, line: 0 });
      r.ellipse(x + 5.1, ey - 0.7, 0.55, 0.4, ink, { g, line: -1, level: 2 });
      r.capsule(x + 4.6, ey - 1.7, x - 6, y - 4.5, 0.26, 0.26, ink, { ...L, level: 0.5 });
      break;
    }
  }

  // ---- facial hair
  const fh = st.facialHair;
  const beard = id.beard;
  if (fh === 'stubble') {
    const hc = kit.mats[id.hair]!.ramp[1];
    r.glazeEllipse(x + 3.2, y + 6.6, 4.2, 1.6, hc, 0.22, [g]);
    r.glazeEllipse(x - 1.4, y + 4.2, 1.6, 2.2, hc, 0.16, [g]);
  }
  if (fh === 'full') {
    // jaw beard hugging the face (clipped to skin) + a short tuft below the chin
    const keepJaw = (lx: number, ly: number) => {
      const X = lx - x, Y = ly - y;
      return Y > 3.4 + 2.7 * Math.exp(-(((X - 3.1) / 2.4) ** 2)) + Math.max(0, -X - 2.5) * 1.5;
    };
    r.ellipse(x + 2.2, y + 3.4, 6.2, 4.6, beard, { g: c.G.hair, clip: id.skin, line: -1, keep: keepJaw });
    r.ellipse(x + 3.0, y + 7.4, 2.8, 1.9, beard, { g: c.G.hair, line: 0, keep: (_lx, ly) => ly > y + 6.4 });
    r.capsule(x + 1.6, y + 7.6, x + 4.2, y + 7.2, 0.16, 0.1, beard, { clip: beard, line: -1, level: 1 });
    r.capsule(x - 3.4, y - 0.4, x - 2.6, y + 4.4, 0.7, 0.7, beard, { g: c.G.hair, clip: id.skin, line: -1 }); // sideburn
  }
  if (fh === 'goatee') {
    r.poly([x + 2.2, y + 6.3, x + 4.2, y + 6.3, x + 3.8, y + 8.8, x + 3.0, y + 9.6, x + 2.4, y + 8.6], beard, { g: c.G.hair, line: 0 });
  }
  if (fh === 'mustache' || fh === 'full' || fh === 'goatee' && seed % 2 === 0) {
    const my = y + 4.45;
    r.capsule(x + 3.0, my - 0.05, x + 1.5, my + 0.55, 0.36, 0.12, beard, { g: c.G.hair, line: -1 });
    r.capsule(x + 3.2, my - 0.05, x + 4.7, my + 0.5, 0.33, 0.11, beard, { g: c.G.hair, line: -1 });
  }

  // ---- mouth (default expression varies per name)
  const mx = x + 3.1, my = y + 5.25;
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
  // nose hint (button or pointed, per name)
  if ((seed >>> 3) % 3 === 0) r.capsule(x + 7.6, y + 2.6, x + 7.0, y + 3.3, 0.22, 0.12, id.skin, { ...L, level: 0.8 });
  else r.capsule(x + 7.4, y + 2.75, x + 7.25, y + 3.15, 0.2, 0.14, id.skin, { ...L, level: 0.8 });
}
