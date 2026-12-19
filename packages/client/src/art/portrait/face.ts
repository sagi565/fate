// Head, face, eyes, brows, mouth, marks, facial hair and hair painting
// (head-local units: cranium r=20 at the origin, face turned toward +x).
import { RGB } from '../core/color';
import type { Model } from './model';
import type { HairShape } from './hair';
import { Painter, Ctx2, V, spline, ellipse, taper, tone, css, mix, linGrad, radGrad, lerp, glowDot } from './paint';

export const EYE_Y = 9.5;
const NEAR_X = -6.4, FAR_X = 12.9;

/** Face silhouette (skin, including the cranium). */
export function facePath(M: Model): Path2D {
  const square = M.fem ? 0 : M.app.bodyType === 'broad' || M.st.stance === 'heavy' ? 1 : 0.5;
  const top: V[] = [[19.4, -2], [14, -14.5], [0, -20.2], [-14, -14.5], [-19.9, -1]];
  let near: V[];
  if (M.creature) near = [[-20.3, 8], [-22.6, 14, 0], [-18.6, 15.2], [-20.6, 20.4, 0], [-15.6, 20.6], [-14.8, 25.4, 0], [-9.5, 24.2]];
  else near = [[-19.2, 9], [-17.6 - square * 0.6, 16.5 + square], [-12.5 - square, 23 + square * 0.6], [-5, 27.4]];
  const chin: V[] = M.creature ? [[4.5, 28.6]] : [[4.4, 29.5, 0.7], [7.2, 29.6, 0.5]];
  const far: V[] = [[12 + square * 0.6, 26.2 - square * 0.3], [16.5 + square * 0.6, 20.2], [19.2, 12.6], [18.6, 7.2, 0.6]];
  return spline([...top, ...near, ...chin, ...far]);
}

const earPath = () => spline([[-16.8, 2.4], [-21.2, 1.4], [-23.6, 5.4], [-23, 11.4], [-20.4, 16.2], [-16.4, 16.8]]);

export function paintNeck(P: Painter, M: Model) {
  const S = M.skin;
  const w = M.neck;
  const neck = spline([[-w + 0.5, 14], [-w - 0.3, 30], [-w - 2.2, 41, 0.4], [w + 4.6, 41, 0.4], [w + 2.8, 30], [w + 2.2, 14]]);
  const face = facePath(M);
  P.part([neck], css(S.base), S.ink, (s) => {
    s.fillStyle = linGrad(s, -w, 0, w + 4, 0, [[0, S.lo, 0.1], [0.6, S.lo, 0.35], [1, S.deep, 0.5]]); s.fillRect(-20, 10, 40, 34);
    s.save(); s.translate(0.6, 3.6); s.fillStyle = css(S.deep, 0.55); s.fill(face); s.restore();
    s.save(); s.translate(0.3, 2); s.fillStyle = css(S.lo, 0.6); s.fill(face); s.restore();
    // sternocleidomastoid hint
    s.strokeStyle = css(S.lo, 0.35); s.lineWidth = 0.5; s.lineCap = 'round';
    s.beginPath(); s.moveTo(w - 0.5, 27); s.quadraticCurveTo(w - 2.5, 35, 1.5, 41); s.stroke();
  });
}

// ------------------------------------------------------------------ eyes
interface EyeShape { w: number; h: number; lift: number; iris: number; slit: boolean }
function eyeShape(M: Model): EyeShape {
  const es = M.app.eyeStyle | 0;
  const base: EyeShape[] = [
    { w: 11.6, h: 11.4, lift: 0.4, iris: 1.06, slit: false },  // round, big
    { w: 12.2, h: 6.4, lift: 2.6, iris: 0.9, slit: false },    // sharp, narrow
    { w: 11.6, h: 9.6, lift: -1.6, iris: 1.02, slit: false },  // gentle, droopy
    { w: 11.8, h: 8.4, lift: 3.4, iris: 0.96, slit: true },    // cat
    { w: 11.8, h: 9.4, lift: 0.8, iris: 1, slit: false },      // calm (heavy lids)
    { w: 11.2, h: 7.4, lift: 1.8, iris: 0.78, slit: false },   // fierce, small iris
  ];
  const e = { ...base[((es % 6) + 6) % 6] };
  if (!M.fem && !M.creature) e.h *= 0.92;
  if (M.creature) { e.h = Math.max(e.h, 9.6); e.iris = 1.15; e.lift = Math.min(e.lift, 0.8); }
  if (M.st.stance === 'feral') e.slit = e.slit || M.creature;
  return e;
}

function paintEye(P: Painter, M: Model, cx: number, cy: number, dir: 1 | -1, k: number) {
  const x = P.x;
  const E = eyeShape(M);
  const ex = M.expr;
  const w = E.w * k, h = E.h * (dir === 1 ? 1 : 0.97);
  const lift = E.lift;
  const lowY = h * 0.44 - ex.squint * h;
  const drop = (y: number) => lerp(y, lowY - h * 0.15, ex.lid);
  const O: V = [-w / 2, h * 0.06 - lift * 0.55, 0];
  const U1: V = [-w * 0.3, drop(-h * 0.44 - lift * 0.35)];
  const U2: V = [w * 0.06, drop(-h * 0.52 - lift * 0.05)];
  const U3: V = [w * 0.36, drop(-h * 0.34)];
  const I: V = [w / 2, h * 0.0 + lift * 0.12, 0.4];
  const L1: V = [w * 0.24, lowY - h * 0.04];
  const L2: V = [-w * 0.12, lowY];
  const L3: V = [-w * 0.4, lowY * 0.55 - lift * 0.2];
  const white = spline([O, U1, U2, U3, I, L1, L2, L3]);
  const iris = M.creature ? mix(M.iris, [20, 14, 24], 0.55) : M.iris;
  const IT = tone(iris, 1.2);
  x.save();
  x.translate(cx, cy); x.scale(dir, 1);
  // sclera
  x.fillStyle = linGrad(x, 0, -h / 2, 0, h / 2, [[0, [214, 212, 230]], [0.45, [246, 244, 248]], [1, [255, 252, 250]]]);
  x.fill(white);
  x.save(); x.clip(white);
  const look = ex.look * dir;
  const rx = w * 0.31 * E.iris, ry = Math.max(Math.min(h * 0.52, w * 0.5), w * 0.36) * E.iris;
  const ix = look, iy = h * 0.06;
  const irisP = ellipse(ix, iy, rx, ry);
  x.fillStyle = linGrad(x, 0, iy - ry, 0, iy + ry, [[0, IT.deep], [0.3, IT.lo], [0.7, IT.base], [1, mix(IT.hi, [255, 255, 255], 0.2)]]);
  x.fill(irisP);
  // lower glow in the iris
  x.fillStyle = radGrad(x, ix, iy + ry * 0.55, 0, rx * 1.1, [[0, mix(IT.hi, M.glow, 0.3), 0.75], [1, IT.hi, 0]]);
  x.fill(irisP);
  x.strokeStyle = css(IT.deep, 0.9); x.lineWidth = Math.max(0.45, P.px * 0.6); x.stroke(irisP);
  // pupil
  const pr = E.slit ? rx * 0.16 : rx * 0.44 * ex.pupil;
  x.fillStyle = css(mix(IT.deep, [8, 4, 14], 0.6));
  x.fill(ellipse(ix, iy + ry * 0.02, pr, ry * (E.slit ? 0.78 : 0.52) * (E.slit ? 1 : ex.pupil)));
  // upper lid shadow
  x.fillStyle = linGrad(x, 0, -h * 0.6, 0, h * 0.1, [[0, [40, 28, 60], 0.6], [0.55, [60, 40, 80], 0.22], [1, [60, 40, 80], 0]]);
  x.fillRect(-w, -h, w * 2, h * 1.1);
  // highlights (light from the upper left in world space)
  x.fillStyle = 'rgba(255,255,255,0.96)';
  x.fill(ellipse(ix - rx * 0.3 * dir, iy - ry * 0.36, rx * 0.36, ry * 0.25, -0.3 * dir));
  x.fillStyle = 'rgba(255,255,255,0.85)';
  x.fill(ellipse(ix + rx * 0.38 * dir, iy + ry * 0.36, Math.max(0.45, rx * 0.13), Math.max(0.45, rx * 0.13)));
  x.restore();
  // line art: upper lash (heavy, flicked at the outer corner), lower lash (light)
  const lashC = mix(M.hairT.deep, [16, 8, 22], 0.6);
  const lw = (M.fem ? 2.2 : 1.7) * Math.max(1, P.px * 0.7);
  const wing: V = [O[0] - (M.fem ? 2 : 1.1), O[1] - (M.fem ? 1.4 : 0.6) - lift * 0.25];
  x.fillStyle = css(lashC);
  x.fill(taper([wing, [O[0] + 0.3, O[1] - 0.1], U1, U2, U3, [I[0] + 0.2, I[1] - 0.1]], lw, lw * 0.35));
  if (M.fem) {
    x.fill(taper([[U1[0] - 0.4, U1[1]], [U1[0] - 2.2, U1[1] - 1.4]], 0.9, 0.2));
    x.fill(taper([[O[0] + 0.6, O[1] - 0.3], [O[0] - 1.6, O[1] - 2.6]], 0.8, 0.2));
  }
  x.globalAlpha = 0.75;
  x.fill(taper([[O[0] + 0.4, O[1] + 0.2], L3, L2], Math.max(0.5, P.px * 0.6), 0.25));
  x.globalAlpha = 1;
  // crease
  if (ex.lid < 0.3) {
    x.strokeStyle = css(M.skin.deep, 0.5); x.lineWidth = Math.max(0.35, P.px * 0.45); x.lineCap = 'round';
    x.stroke(spline([[U1[0] - 0.4, U1[1] - 1.7], [U2[0], U2[1] - 1.6], [U3[0] + 0.2, U3[1] - 1.2]], false));
  }
  x.restore();
}

function paintBrows(P: Painter, M: Model) {
  const x = P.x;
  const E = eyeShape(M);
  const ex = M.expr;
  const by = EYE_Y - E.h * 0.55 - 2.6 - ex.browRaise;
  const t = ex.browTilt;
  const kind = M.st.brows;
  const [w0, w1, arch] = kind === 'thick' ? [3, 1.8, 0.5] : kind === 'thin' ? [1, 0.4, 0.9] : kind === 'sharp' ? [2.1, 0.35, 0.2] : kind === 'angled' ? [2.3, 0.6, -0.2] : [1.6, 0.55, 1];
  const extra = kind === 'angled' ? 1.4 : 0;
  const c = mix(M.hairT.base, M.hairT.deep, 0.55);
  const brow = mix(c, [20, 10, 26], 0.25);
  x.fillStyle = css(brow);
  const near: V[] = [[-1.8, by + 0.6 + (t + extra) * 0.55], [-7, by - arch - (t + extra) * 0.15], [-12.5, by + 1 - (t + extra) * 0.2 + (kind === 'sharp' ? 0.4 : 0)]];
  const fa = ex.browAsym;
  const far: V[] = [[9.2, by + 0.6 + (t + extra) * 0.55], [13.6, by - arch * 0.8 - fa - (t + extra) * 0.12], [17.8, by + 0.8 - fa * 0.7 - (t + extra) * 0.2]];
  x.fill(taper(near, w0, w1));
  x.fill(taper(far, w0 * 0.85, w1 * 0.9));
}

function paintMouth(P: Painter, M: Model) {
  const x = P.x;
  const mx = 6.2, my = 22.4;
  const lip = mix(M.skin.deep, [90, 20, 40], 0.45);
  const inside = mix([110, 30, 44], M.skin.deep, 0.2);
  const lw = Math.max(0.55, P.px * 0.75);
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = css(lip); x.lineWidth = lw;
  const open = (top: V[], bot: V[], teeth: boolean, tongue: boolean, fang: boolean) => {
    const p = spline([...top, ...bot.slice().reverse()]);
    x.fillStyle = css(inside); x.fill(p);
    x.save(); x.clip(p);
    if (teeth) { x.fillStyle = '#fbf8f4'; x.fillRect(mx - 6, top[1][1] - 2, 12, 2.9); x.fillStyle = 'rgba(120,110,130,0.35)'; x.fillRect(mx - 6, top[1][1] + 0.6, 12, 0.35); }
    if (tongue) { x.fillStyle = css([232, 112, 122]); x.fill(ellipse(mx + 0.5, bot[1][1] + 0.4, 3.2, 1.9)); }
    x.restore();
    if (fang) {
      x.fillStyle = '#fbf8f4';
      const f = new Path2D(); f.moveTo(mx - 3.2, top[1][1] - 0.2); f.lineTo(mx - 2.2, top[1][1] + 2.4); f.lineTo(mx - 1.2, top[1][1] + 0.2); f.closePath(); x.fill(f);
    }
    x.stroke(p);
  };
  const under = () => { x.save(); x.strokeStyle = css(M.skin.deep, 0.45); x.lineWidth = lw * 0.8; x.beginPath(); x.moveTo(mx - 1.6, my + 3.1); x.quadraticCurveTo(mx + 0.2, my + 3.7, mx + 1.6, my + 3.1); x.stroke(); x.restore(); };
  const corner = (cx: number, cy: number, up: number) => { x.save(); x.lineWidth = lw * 0.6; x.beginPath(); x.moveTo(cx - 0.3, cy - up * 0.9); x.quadraticCurveTo(cx + 0.5, cy, cx - 0.1, cy + up * 0.7); x.stroke(); x.restore(); };
  switch (M.expr.mouth) {
    case 'smile':
      x.stroke(spline([[mx - 4.6, my - 1], [mx - 1.2, my + 1.2], [mx + 2.2, my + 0.9], [mx + 3.6, my - 0.7]], false));
      corner(mx - 4.7, my - 1.1, 0.8); under(); break;
    case 'calm': x.stroke(spline([[mx - 3.4, my - 0.2], [mx + 0.2, my + 0.7], [mx + 3, my - 0.1]], false)); under(); break;
    case 'flat':
      x.stroke(spline([[mx - 3.8, my + 0.6], [mx - 1, my + 0.1], [mx + 1.6, my + 0.1], [mx + 3.4, my + 0.8]], false));
      x.save(); x.strokeStyle = css(M.skin.deep, 0.35); x.lineWidth = lw * 0.8; x.beginPath(); x.moveTo(mx - 2.4, my + 3.4); x.lineTo(mx + 1.8, my + 3.4); x.stroke(); x.restore();
      break;
    case 'smirk':
      x.stroke(spline([[mx - 3.6, my + 0.7], [mx - 0.4, my + 0.8], [mx + 2.4, my - 0.2], [mx + 4, my - 2]], false));
      corner(mx + 4.2, my - 2.1, 1.1); under(); break;
    case 'grin':
      open([[mx - 5, my - 1.3], [mx - 1, my - 0.4], [mx + 2.4, my - 0.6], [mx + 4.4, my - 2]], [[mx - 5, my - 1.3], [mx - 1.4, my + 2.6], [mx + 2, my + 2.2], [mx + 4.4, my - 2]], true, false, false);
      corner(mx - 5.1, my - 1.4, 0.9); break;
    case 'open':
      open([[mx - 4, my - 1], [mx - 0.6, my - 0.2], [mx + 2.2, my - 0.4], [mx + 3.8, my - 1.4]], [[mx - 4, my - 1], [mx - 1, my + 4], [mx + 2, my + 3.4], [mx + 3.8, my - 1.4]], false, true, false); break;
    case 'fang':
      open([[mx - 4.6, my - 0.4], [mx - 1, my - 0.8], [mx + 2.2, my - 0.8], [mx + 4.2, my - 1.4]], [[mx - 4.6, my - 0.4], [mx - 1, my + 3.2], [mx + 2, my + 2.6], [mx + 4.2, my - 1.4]], true, true, true); break;
    case 'cat': {
      const p = new Path2D();
      p.moveTo(mx - 3.6, my - 1.6); p.quadraticCurveTo(mx - 1.8, my + 1, mx, my - 1.2); p.quadraticCurveTo(mx + 1.8, my + 1, mx + 3.6, my - 1.6);
      if (M.st.stance === 'athletic' || M.st.stance === 'casual' || M.st.stance === 'swagger') open([[mx - 2.2, my - 0.4], [mx, my - 0.6], [mx + 2.2, my - 0.4]], [[mx - 2.2, my - 0.4], [mx, my + 3.4], [mx + 2.2, my - 0.4]], false, true, false);
      x.stroke(p);
      break;
    }
  }
  x.restore();
}

function paintNose(P: Painter, M: Model) {
  const x = P.x;
  if (M.creature) {
    x.fillStyle = css(mix(M.skin.deep, [30, 10, 20], 0.6));
    x.fill(spline([[7.4, 15.4], [10.2, 15.2], [8.8, 17]]));
    return;
  }
  x.save(); x.lineCap = 'round';
  x.strokeStyle = css(M.skin.deep, 0.85); x.lineWidth = Math.max(0.5, P.px * 0.7);
  x.stroke(spline([[9.4, 12.4], [10.3, 16.2], [8.6, 17.2]], false));
  x.fillStyle = css(M.skin.lo, 0.5);
  x.fill(spline([[8.8, 12], [10.1, 16.6], [8, 17.6], [7.2, 16.2]]));
  x.fillStyle = 'rgba(255,255,255,0.35)'; x.fill(ellipse(8.2, 15.2, 0.6, 1));
  x.restore();
}

function paintMarks(P: Painter, M: Model, late: boolean) {
  const x = P.x;
  const mk = M.st.mark;
  const L = Math.max(0.45, P.px * 0.6);
  x.save(); x.lineCap = 'round';
  if (!late) switch (mk) {
    case 'whiskers': {
      x.strokeStyle = css(mix(M.skin.deep, [40, 20, 30], 0.4), 0.9); x.lineWidth = L * 1.1;
      for (let i = 0; i < 3; i++) {
        x.beginPath(); x.moveTo(-15, 13.6 + i * 2); x.lineTo(-9.8, 14.6 + i * 1.6); x.stroke();
        x.beginPath(); x.moveTo(14.2, 14.6 + i * 1.6); x.lineTo(18.2, 13.8 + i * 2); x.stroke();
      }
      break;
    }
    case 'freckles': {
      x.fillStyle = css(mix(M.skin.deep, [150, 70, 40], 0.4), 0.7);
      const pts = [[-10, 14], [-7.5, 15.5], [-5, 14.2], [-8.8, 16.8], [-3.5, 15.8], [11.6, 14.2], [13.6, 15.6], [15.4, 14.2], [12.6, 16.6], [5.5, 13.6], [3.4, 14.8]];
      for (const [a, b] of pts) x.fill(ellipse(a, b, 0.45, 0.4));
      break;
    }
    case 'blush': {
      const c: RGB = M.creature ? [232, 56, 48] : [255, 96, 120];
      if (M.creature) { x.fillStyle = css(c, 0.95); x.fill(ellipse(-11, 17.5, 4.4, 3.8)); x.fill(ellipse(16.8, 17.5, 2.6, 3.4)); }
      else {
        x.fillStyle = css(c, 0.38); x.fill(ellipse(-9.5, 17, 4.2, 2.4)); x.fill(ellipse(15, 17, 2.6, 2));
        x.strokeStyle = css(mix(c, [180, 40, 60], 0.4), 0.6); x.lineWidth = L * 0.8;
        for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-12 + i * 2, 18); x.lineTo(-11 + i * 2, 16); x.stroke(); }
      }
      break;
    }
    case 'stripes': {
      x.fillStyle = css(mix(M.hairT.deep, [30, 10, 20], 0.5), 0.9);
      for (let i = 0; i < 2; i++) {
        x.fill(taper([[-19.5, 13 + i * 4], [-15.5, 13.6 + i * 3.6], [-12, 14.8 + i * 2.8]], 2.2, 0.2));
        x.fill(taper([[19.4, 13 + i * 4], [17, 13.6 + i * 3.5], [14.8, 14.6 + i * 2.8]], 1.8, 0.2));
      }
      x.fill(taper([[0, -9], [2, -5], [3.5, -2.5]], 2, 0.2));
      break;
    }
    case 'tattoo': {
      const tc = mix(M.trim.base, M.glow, 0.4); x.strokeStyle = css(tc, 0.95); x.lineWidth = L * 1.6;
      x.stroke(spline([[-13.5, 15], [-10.5, 18.6], [-6.2, 18.4], [-4.8, 16.6]], false));
      x.lineWidth = L * 1.2; x.stroke(spline([[-12, 20.5], [-9, 21.4], [-7, 20.4]], false));
      x.fillStyle = css(tc, 0.95); x.fill(ellipse(-4.6, 16.2, 0.9, 0.9));
      break;
    }
    case 'scar': {
      const p = spline([[-12.5, 0.5], [-8.6, 9], [-4.2, 19.5]], false);
      x.strokeStyle = css(mix(M.skin.deep, [120, 30, 40], 0.3), 0.9); x.lineWidth = L * 2.8; x.stroke(p);
      x.strokeStyle = css(mix(M.skin.hi, [255, 200, 200], 0.5)); x.lineWidth = L * 1.2; x.stroke(p);
      x.strokeStyle = css(M.skin.deep, 0.6); x.lineWidth = L * 0.7;
      for (const [a, b] of [[-11.4, 3], [-7.4, 12.6], [-5.5, 16.4]]) { x.beginPath(); x.moveTo(a - 1.1, b + 0.5); x.lineTo(a + 1.1, b - 0.4); x.stroke(); }
      break;
    }
  }
  if (late) switch (mk) {
    case 'gem': {
      const g = M.glow, gc = mix(M.acc.base, g, 0.4);
      const p = spline([[5.4, -7.5, 0], [7.4, -4.6, 0], [5.4, -1.4, 0], [3.4, -4.6, 0]]);
      glowDot(x, 5.4, -4.5, 6, g, 0.5);
      x.fillStyle = linGrad(x, 3.4, -7.5, 7.4, -1.4, [[0, mix(gc, [255, 255, 255], 0.6)], [0.5, gc], [1, mix(gc, [30, 10, 40], 0.5)]]);
      x.fill(p); x.strokeStyle = css(M.gold.ink); x.lineWidth = L; x.stroke(p);
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.fill(ellipse(4.8, -5.4, 0.6, 0.9));
      break;
    }
    case 'eyepatch': {
      const c = mix(M.sec.deep, [20, 16, 24], 0.6);
      x.strokeStyle = css(c); x.lineWidth = 1.2;
      x.stroke(spline([[-19.5, -3], [0, -6], [12.5, 6.5]], false));
      x.stroke(spline([[13.6, 8], [17, 8.6], [20, 7.2]], false));
      const p = spline([[9, 5.5], [14, 4.2], [17.6, 7], [16.6, 12.6], [12.4, 14.2], [9.2, 11.4]]);
      P.part([p], css(c), [10, 6, 14], (s) => { s.fillStyle = css([255, 255, 255], 0.12); s.fill(ellipse(11.8, 7.6, 2.4, 1.4)); });
      break;
    }
  }
  x.restore();
}

function paintFacialHair(P: Painter, M: Model) {
  const fh = M.st.facialHair;
  if (fh === 'none') return;
  const x = P.x;
  const H = M.hairT;
  if (fh === 'stubble') {
    const p = spline([[-18.4, 11], [-16, 18], [-11, 24], [-4, 28], [5.5, 30], [12, 26.4], [16.6, 20], [18.9, 13], [15.6, 17.6], [11, 22], [6, 24.6], [1, 21.5], [-6, 21.6], [-12.6, 18]]);
    x.fillStyle = css(mix(H.base, M.skin.lo, 0.35), 0.3); x.fill(p);
    return;
  }
  const must = spline([[6.6, 19.6], [10.6, 19.4], [12.6, 21.6, 0], [9.6, 20.8], [6.6, 21], [3.4, 21], [0.4, 22.4, 0], [2.4, 19.8]]);
  const parts: Path2D[] = [];
  if (fh === 'full') parts.push(spline([[-19, 10], [-17.4, 20], [-11, 28.5], [-2, 34], [5.2, 37.5, 0], [12, 32], [17.4, 22], [19.3, 13], [16.2, 19], [12.6, 24.4], [8.6, 26.4], [6.2, 25.4], [3.4, 26.4], [-0.4, 23.8], [-7.6, 22.4], [-13.4, 18.6], [-16.6, 11]]));
  if (fh === 'goatee') parts.push(spline([[3.6, 25.4], [6.4, 25], [9, 25.6], [8.4, 29.8], [6.4, 34, 0], [4.2, 29.8]]));
  parts.push(must);
  P.part(parts, css(H.base), H.ink, (s) => {
    s.fillStyle = linGrad(s, 0, 18, 0, 38, [[0, H.hi, 0.4], [1, H.lo, 0.6]]); s.fillRect(-25, 15, 50, 30);
    s.strokeStyle = css(H.lo, 0.7); s.lineWidth = 0.4;
    for (let i = 0; i < 9; i++) { const xx = -14 + i * 3.6; s.beginPath(); s.moveTo(xx, 22 + Math.abs(i - 5) * -0.6); s.lineTo(xx + 1.6, 30 - Math.abs(i - 5) * 0.9); s.stroke(); }
  }, { lw: 0.8 });
}

/** Ear (behind the face), skin + creature ears handled in headwear. */
export function paintEar(P: Painter, M: Model) {
  if (M.creature && M.head === 'ears') return;
  const S = M.skin;
  P.part([earPath()], css(S.base), S.ink, (s) => {
    s.fillStyle = css(S.lo, 0.75); s.fill(spline([[-17.5, 4.8], [-20.6, 4.2], [-21.6, 7.6], [-20.2, 12.6], [-17.8, 14.2], [-18.6, 9.5]]));
    s.fillStyle = css(S.deep, 0.5); s.fill(ellipse(-18.8, 9.4, 1.3, 2.4));
  });
}

/** Face + features. `casters` are shapes that throw a soft shadow onto the face (fringe, brims). */
export function paintFace(P: Painter, M: Model, casters: Path2D[]) {
  const S = M.skin;
  const face = facePath(M);
  P.part([face], css(S.base), S.ink, (s) => {
    s.fillStyle = radGrad(s, -6, 4, 2, 26, [[0, S.hi, 0.55], [0.6, S.hi, 0], [1, S.base, 0]]); s.fillRect(-30, -30, 60, 70);
    // far-side cel shadow
    s.fillStyle = css(S.lo, 0.55);
    s.fill(spline([[18.6, -4], [15.2, 4], [15.8, 9.4], [16.4, 13], [13, 20.6], [7.4, 27.6], [13, 31], [22, 22], [24, 4]]));
    // under-jaw form shadow
    s.fillStyle = linGrad(s, 0, 20, 0, 31, [[0, S.lo, 0], [1, S.lo, 0.45]]); s.fillRect(-25, 20, 50, 12);
    // blush
    s.fillStyle = radGrad(s, -8.5, 16.5, 0, 6, [[0, [255, 120, 130], 0.32], [1, [255, 120, 130], 0]]); s.fillRect(-16, 9, 16, 16);
    s.fillStyle = radGrad(s, 15, 16.5, 0, 4, [[0, [255, 120, 130], 0.26], [1, [255, 120, 130], 0]]); s.fillRect(10, 11, 10, 12);
    // cast shadows (fringe, brims)
    s.save(); s.translate(0.9, 2.4); s.fillStyle = css(mix(S.lo, S.deep, 0.35), 0.85);
    for (const c of casters) s.fill(c);
    s.restore();
    if (M.hair === 'bald') {
      s.fillStyle = radGrad(s, -6, -12, 0, 9, [[0, [255, 255, 255], 0.75], [0.4, [255, 255, 255], 0.25], [1, [255, 255, 255], 0]]);
      s.fill(ellipse(-6, -12, 8, 5, -0.5));
    }
  });
  paintMarks(P, M, false);
  paintEye(P, M, NEAR_X, EYE_Y, 1, 1);
  if (M.st.mark !== 'eyepatch') paintEye(P, M, FAR_X, EYE_Y, -1, 0.78);
  paintNose(P, M);
  paintMouth(P, M);
  paintFacialHair(P, M);
}

export function paintBrowsAndLate(P: Painter, M: Model) {
  paintBrows(P, M);
  paintMarks(P, M, true);
}

// ------------------------------------------------------------------ hair
function tipsOf(shapes: V[][]): [number, number][] {
  const out: [number, number][] = [];
  for (const s of shapes) for (const p of s) if (p[2] === 0) out.push([p[0], p[1]]);
  return out;
}

const SMOOTH = new Set(['short', 'long', 'ponytail', 'bob', 'twintails', 'sideswept', 'bun', 'slick', 'undercut', 'braid', 'hime', 'topknot', 'shaggy', 'pigtails', 'waves']);

function hairShade(s: Ctx2, P: Painter, M: Model, shapes: V[][], kind: 'back' | 'front', H: HairShape) {
  const T = M.hairT;
  // key light from the upper left, shadow toward the lower right and the back layer
  s.fillStyle = linGrad(s, -22, -24, 22, 30, [[0, T.hi, 0.5], [0.45, T.base, 0], [1, T.deep, kind === 'back' ? 0.7 : 0.45]]);
  s.fillRect(-60, -70, 120, 140);
  if (kind === 'back') { s.fillStyle = css(T.deep, 0.35); s.fillRect(-60, -70, 120, 140); }
  // strands
  const tips = tipsOf(shapes);
  s.lineCap = 'round';
  for (const [tx, ty] of tips) {
    const cx = -1, cy = kind === 'back' ? -2 : -6;
    const dx = cx - tx, dy = cy - ty, d = Math.hypot(dx, dy) || 1;
    const L = Math.min(d * 0.5, 14);
    const ex = tx + dx / d * L, ey = ty + dy / d * L;
    const bx = (tx + ex) / 2 - dy / d * 1.6, by = (ty + ey) / 2 + dx / d * 1.6;
    s.strokeStyle = css(T.deep, 0.65); s.lineWidth = Math.max(0.35, P.px * 0.5);
    s.beginPath(); s.moveTo(tx - dx / d * 0.5, ty - dy / d * 0.5); s.quadraticCurveTo(bx, by, ex, ey); s.stroke();
    s.strokeStyle = css(T.hi, 0.35); s.lineWidth = Math.max(0.5, P.px * 0.6);
    s.beginPath(); s.moveTo(tx + dx / d * 2.5 + 0.8, ty + dy / d * 2.5); s.quadraticCurveTo(bx + 1.2, by, ex + 0.6, ey); s.stroke();
  }
  // flow lines from the crown outward
  if (kind === 'front' && SMOOTH.has(M.hair)) {
    s.strokeStyle = css(T.deep, 0.45); s.lineWidth = Math.max(0.3, P.px * 0.45);
    for (let i = 0; i < 9; i++) {
      const a = (195 + i * 18) * Math.PI / 180;
      const r1 = 26;
      s.beginPath(); s.moveTo(-1 + Math.cos(a) * 7, -8 + Math.sin(a) * 7);
      s.quadraticCurveTo(-1 + Math.cos(a + 0.25) * 16, -8 + Math.sin(a + 0.25) * 16, -1 + Math.cos(a + 0.1) * r1, -8 + Math.sin(a + 0.1) * r1); s.stroke();
    }
  }
  if (kind === 'front' && H.top < -30 && !H.curls) {
    // big spiky silhouettes: a glossy sliver along each lock instead of a ring
    for (const [tx, ty] of tips) {
      if (ty > -4) continue;
      const cx = -1, cy = -6, dx = cx - tx, dy = cy - ty, d = Math.hypot(dx, dy) || 1;
      const a: V = [tx + dx / d * d * 0.18 + 0.6, ty + dy / d * d * 0.18];
      const b: V = [tx + dx / d * d * 0.42 + 1.4, ty + dy / d * d * 0.42 + 0.4];
      const c: V = [tx + dx / d * d * 0.62 + 1.2, ty + dy / d * d * 0.62 + 0.8];
      s.fillStyle = css(mix(T.hi, [255, 255, 255], 0.2), 0.42);
      s.fill(taper([a, b, c], 2.6, 0.4));
    }
  }
  if (kind === 'front' && M.hair !== 'afro' && H.top >= -30) {
    // angel ring: a sheen band across the crown with a toothed lower edge
    const ring = new Path2D();
    const r0 = H.top < -40 ? 20 : 17.5, r1 = r0 - 3.2;
    const a0 = 200, a1 = 312, n = 12;
    for (let i = 0; i <= n; i++) {
      const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
      const px = Math.cos(a) * r0 - 2, py = Math.sin(a) * r0 * 0.92 - 2;
      if (i === 0) ring.moveTo(px, py); else ring.lineTo(px, py);
    }
    for (let i = n; i >= 0; i--) {
      const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
      const rr = i % 2 ? r1 - 1.8 : r1;
      ring.lineTo(Math.cos(a) * rr - 2, Math.sin(a) * rr * 0.92 - 2);
    }
    ring.closePath();
    s.fillStyle = css(mix(T.hi, [255, 255, 255], 0.2), 0.4); s.fill(ring);
  }
  if (H.curls) {
    s.strokeStyle = css(T.lo, 0.7); s.lineWidth = Math.max(0.4, P.px * 0.5);
    const R = M.R;
    for (let i = 0; i < 16; i++) {
      const a = R() * Math.PI * 2, r = 8 + R() * 18;
      const cx = Math.cos(a) * r - 2, cy = Math.sin(a) * r * 0.9 - 8;
      s.beginPath(); s.arc(cx, cy, 1.6 + R(), R() * 6, R() * 6 + 4); s.stroke();
    }
  }
  // tip tint
  if (M.hairTint) {
    const t = M.hairTint;
    const up = H.top < -30;
    for (const [tx, ty] of tips) {
      if (up ? ty > -8 : ty < -2) continue;
      s.fillStyle = radGrad(s, tx, ty, 0, 9, [[0, t, 0.95], [0.5, t, 0.55], [1, t, 0]]); s.fillRect(tx - 9, ty - 9, 18, 18);
    }
    if (!tips.length || H.curls) { s.fillStyle = radGrad(s, -2, -6, 16, 34, [[0, t, 0], [1, t, 0.85]]); s.fillRect(-60, -70, 120, 140); }
  }
  if (M.st.hairFx === 'glow') {
    s.fillStyle = radGrad(s, -2, -12, 0, 30, [[0, M.glow, 0.35], [1, M.glow, 0]]); s.fillRect(-60, -70, 120, 140);
  }
}

export function paintHair(P: Painter, M: Model, H: HairShape, kind: 'back' | 'front') {
  const shapes = kind === 'back' ? H.back : H.front;
  const T = M.hairT;
  if (kind === 'front' && H.stubble) {
    P.part(H.stubble.map((s) => spline(s)), css(mix(T.base, M.skin.base, 0.35), 0.92), null, (s) => {
      s.fillStyle = linGrad(s, -20, -20, 20, 10, [[0, T.hi, 0.25], [1, T.deep, 0.35]]); s.fillRect(-30, -30, 60, 50);
      s.fillStyle = css(T.deep, 0.25);
      const R = M.R;
      for (let i = 0; i < 70; i++) s.fillRect(-20 + R() * 40, -21 + R() * 24, 0.35, 0.35);
    });
  }
  if (!shapes.length) return;
  const paths = shapes.map((s) => spline(s));
  if (M.st.hairFx === 'glow' || M.st.hairFx === 'flicker') {
    const x = P.x;
    x.save(); x.shadowColor = css(M.glow, 0.9); x.shadowBlur = 22 / P.px * 0.35; x.fillStyle = css(M.glow, 0.5);
    for (const p of paths) x.fill(p);
    x.restore();
  }
  P.part(paths, css(T.base), T.ink, (s) => hairShade(s, P, M, shapes, kind, H));
}

/** Braid lobes + ties (after the front hair). */
export function paintHairExtras(P: Painter, M: Model, H: HairShape) {
  const T = M.hairT;
  if (H.braid) {
    const b = H.braid;
    for (let i = 0; i < b.length; i++) {
      const [bx, by] = b[i];
      const w = 4.6 - i * 0.28;
      const p = ellipse(bx + (i % 2 ? 1 : -1) * 0.9, by, w, 3.7, (i % 2 ? 0.5 : -0.5));
      P.part([p], css(T.base), T.ink, (s) => {
        s.fillStyle = linGrad(s, bx - w, by - 3, bx + w, by + 3, [[0, T.hi, 0.6], [1, T.deep, 0.55]]); s.fillRect(bx - 8, by - 6, 16, 12);
      }, { lw: 0.8 });
    }
    const [ex, ey] = b[b.length - 1];
    P.part([spline([[ex - 2, ey + 3], [ex + 2, ey + 3], [ex + 3, ey + 10, 0], [ex, ey + 8], [ex - 3, ey + 10, 0]])], css(T.base), T.ink);
  }
  for (const [tx, ty, r] of H.ties ?? []) {
    P.part([ellipse(tx, ty, r * 0.75, r)], css(M.acc.base), M.acc.ink, (s) => {
      s.fillStyle = css(M.acc.hi, 0.8); s.fill(ellipse(tx - r * 0.25, ty - r * 0.35, r * 0.3, r * 0.4));
    }, { lw: 0.8 });
  }
}

/** Energy fx over the hair: floating strands, flickering flame/arc tips. */
export function paintHairFx(P: Painter, M: Model, H: HairShape) {
  const fx = M.st.hairFx;
  if (!fx || fx === 'none' || fx === 'glow') return;
  const x = P.x;
  const R = M.R;
  const tips = tipsOf([...H.front, ...H.back]);
  const g = M.glow;
  if (fx === 'float') {
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const tx = -24 + R() * 48, ty = -30 - R() * 14;
      glowDot(x, tx, ty, 1.6 + R() * 1.8, mix(g, [255, 255, 255], 0.4), 0.7);
    }
    x.restore();
    for (let i = 0; i < 3; i++) {
      const bx = -12 + i * 10, by = -18 - (i % 2) * 3;
      const p = spline([[bx, by], [bx - 3 + i * 2, by - 9], [bx + 1 + i, by - 16, 0], [bx + 1.2 - i * 0.5, by - 8], [bx + 2, by]]);
      P.part([p], css(M.hairT.base), M.hairT.ink, (s) => { s.fillStyle = css(M.hairT.hi, 0.4); s.fillRect(bx - 6, by - 20, 6, 22); }, { lw: 0.7 });
    }
    return;
  }
  // flicker: flame tongues / electric arcs licking off the tips
  const elec = M.look.elements.includes('lightning');
  x.save(); x.globalCompositeOperation = 'lighter';
  const use = tips.filter((t) => t[1] < 0).slice(0, 10);
  for (const [tx, ty] of use) {
    const c = mix(g, [255, 255, 255], 0.2);
    if (elec) {
      x.strokeStyle = css(c, 0.9); x.lineWidth = Math.max(0.5, P.px * 0.7); x.lineJoin = 'miter';
      x.beginPath(); x.moveTo(tx, ty);
      let px = tx, py = ty;
      for (let k = 0; k < 3; k++) { px += (R() - 0.5) * 5; py -= 2 + R() * 2.5; x.lineTo(px, py); }
      x.stroke();
      glowDot(x, tx, ty, 3, c, 0.6);
    } else {
      const h = 4 + R() * 4;
      x.fillStyle = linGrad(x, tx, ty, tx, ty - h, [[0, c, 0.85], [1, M.elem, 0]]);
      x.fill(spline([[tx - 1.6, ty + 0.5], [tx - 0.4, ty - h * 0.6], [tx + (R() - 0.5) * 2, ty - h, 0], [tx + 1.4, ty - h * 0.5], [tx + 1.6, ty + 0.5]]));
    }
  }
  x.restore();
}
