// Head, face, eyes, brows, mouth, marks, facial hair and hair painting
// (head-local units: cranium r=20 at the origin, face turned toward +x).
import { RGB } from '../core/color';
import type { Model } from './model';
import type { HairShape } from './hair';
import { Painter, Ctx2, V, spline, ellipse, taper, tone, css, mix, linGrad, radGrad, lerp, glowDot, twinkle } from './paint';

export const EYE_Y = 11.2;
const NEAR_X = -6.8, FAR_X = 12.9;

/** Face silhouette (skin, including the cranium): chibi — round cranium, full cheeks, small chin. */
export function facePath(M: Model): Path2D {
  const sq = M.fem ? 0 : M.app.bodyType === 'broad' || M.st.stance === 'heavy' ? 1 : 0.4;
  const top: V[] = [[19.8, -2], [14.6, -14.6], [0, -20.4], [-14.6, -14.6], [-20.4, -1]];
  let near: V[];
  if (M.creature) near = [[-20.6, 8], [-22.8, 14, 0], [-19, 15.4], [-20.8, 20.4, 0], [-16, 20.8], [-14.6, 25, 0], [-9, 24.6]];
  else near = [[-20.6, 7.6], [-20 - sq * 0.4, 15.2], [-16.4 - sq * 0.8, 21.4 + sq * 0.4], [-9.6 - sq * 0.6, 25.8 + sq * 0.3], [-1.6, 27.8]];
  const chin: V[] = M.creature ? [[4.4, 27.6]] : [[4.6, 28.4, 0.55]];
  const far: V[] = [[10.4 + sq * 0.4, 26.6], [15.8 + sq * 0.4, 22], [19 + sq * 0.2, 15], [19.8, 7.4, 0.7]];
  return spline([...top, ...near, ...chin, ...far]);
}

const earPath = () => spline([[-17.4, 4.4], [-21.6, 3.2], [-24, 7.2], [-23.4, 12.6], [-20.8, 16.8], [-17, 17.4]]);

export function paintNeck(P: Painter, M: Model) {
  const S = M.skin;
  const w = M.neck;
  const neck = spline([[-w + 1.5, 16], [-w + 0.6, 30], [-w - 1.6, 38, 0.4], [w + 5, 38, 0.4], [w + 3.6, 30], [w + 3, 16]]);
  const face = facePath(M);
  P.part([neck], css(S.base), S.ink, (s) => {
    // hard cel shadow under the chin + darker far side
    s.fillStyle = css(mix(S.lo, S.deep, 0.25)); s.fill(spline([[w + 0.4, 18], [w + 6, 18], [w + 6, 40], [w + 0.8, 40], [w + 1.6, 30]]));
    s.save(); s.translate(0.5, 3.4); s.fillStyle = css(mix(S.lo, S.deep, 0.4)); s.fill(face); s.restore();
  });
}

// ------------------------------------------------------------------ eyes
interface EyeShape { w: number; h: number; lift: number; iris: number; slit: boolean }
function eyeShape(M: Model): EyeShape {
  const es = M.app.eyeStyle | 0;
  const base: EyeShape[] = [
    { w: 13.2, h: 16, lift: 0.4, iris: 1, slit: false },       // round, huge
    { w: 13.8, h: 12, lift: 2.6, iris: 0.95, slit: false },     // sharp
    { w: 13.4, h: 14.6, lift: -1.8, iris: 1, slit: false },     // gentle, droopy
    { w: 13.6, h: 13.6, lift: 3, iris: 0.98, slit: true },      // cat
    { w: 13.4, h: 14.6, lift: 0.8, iris: 1, slit: false },      // calm (heavy lids)
    { w: 13, h: 12.4, lift: 1.8, iris: 0.86, slit: false },     // fierce
  ];
  const e = { ...base[((es % 6) + 6) % 6] };
  if (!M.fem && !M.creature) e.h *= 0.92;
  if (M.creature) { e.h = Math.max(e.h, 14.6); e.iris = 1.08; e.lift = Math.min(e.lift, 0.8); }
  if (M.st.stance === 'feral') e.slit = e.slit || M.creature;
  return e;
}

/**
 * Big glossy chibi eye: heavy lash line with an outer flick, a tall iris with a
 * hard dark top band, a bright lower crescent, a big pupil and two catch lights.
 * The near eye is full size, the far one foreshortened (k < 1).
 */
function paintEye(P: Painter, M: Model, cx: number, cy: number, dir: 1 | -1, k: number) {
  const x = P.x;
  const E = eyeShape(M);
  const ex = M.expr;
  const w = E.w * k, h = E.h;
  const lift = E.lift;
  const lowY = h * 0.46 - ex.squint * h * 0.8;
  const drop = (y: number) => lerp(y, lowY - h * 0.2, ex.lid);
  const O: V = [-w / 2, h * 0.02 - lift * 0.5, 0];
  const U1: V = [-w * 0.3, drop(-h * 0.42 - lift * 0.3)];
  const U2: V = [w * 0.08, drop(-h * 0.5 - lift * 0.04)];
  const U3: V = [w * 0.38, drop(-h * 0.34 + lift * 0.1)];
  const I: V = [w / 2, -h * 0.04 + lift * 0.14, 0.5];
  const L1: V = [w * 0.32, lowY - h * 0.08];
  const L2: V = [-w * 0.04, lowY];
  const L3: V = [-w * 0.36, lowY * 0.66 - lift * 0.18];
  const open = spline([O, U1, U2, U3, I, L1, L2, L3]);
  const iris = M.creature ? mix(M.iris, [24, 16, 30], 0.35) : M.iris;
  const IT = tone(iris, 1.25);
  const dark = mix(IT.deep, [10, 6, 20], 0.55);
  x.save();
  x.translate(cx, cy); x.scale(dir, 1);
  // sclera (cool white, hard lid shadow under the lash line)
  x.fillStyle = css([250, 248, 252]);
  x.fill(open);
  x.save(); x.clip(open);
  const look = ex.look * dir * 0.7;
  const rx = w * 0.37 * E.iris, ry = h * 0.47 * E.iris;
  const ix = look + w * 0.02, iy = h * 0.06;
  const irisP = ellipse(ix, iy, rx, ry);
  x.fillStyle = css(IT.base); x.fill(irisP);
  x.save(); x.clip(irisP);
  // lower bright crescent + glow
  x.fillStyle = css(mix(IT.hi, M.glow, 0.2)); x.fill(ellipse(ix, iy + ry * 0.5, rx * 0.92, ry * 0.7));
  x.fillStyle = css(mix(IT.hi, [255, 255, 255], 0.45), 0.85); x.fill(ellipse(ix, iy + ry * 0.86, rx * 0.6, ry * 0.3));
  // hard dark band at the top of the iris (shadow of the lid)
  x.fillStyle = css(IT.deep); x.fill(ellipse(ix, iy - ry * 0.7, rx * 1.25, ry * 0.7));
  if (M.irisV === 1) { x.strokeStyle = css(mix(IT.hi, [255, 255, 255], 0.3), 0.55); x.lineWidth = Math.max(0.3, P.px * 0.45); x.stroke(ellipse(ix, iy + ry * 0.05, rx * 0.74, ry * 0.76)); }
  if (M.irisV === 3) { x.fillStyle = css(mix(M.glow, M.elem, 0.4), 0.45); x.fill(ellipse(ix, iy + ry * 0.7, rx * 0.9, ry * 0.42)); }
  x.restore();
  x.strokeStyle = css(dark); x.lineWidth = Math.max(0.5, P.px * 0.75); x.stroke(irisP);
  // pupil
  const pr = E.slit ? 0 : rx * 0.36 * ex.pupil;
  x.fillStyle = css(dark);
  if (E.slit) x.fill(ellipse(ix, iy, rx * 0.16, ry * 0.72));
  else x.fill(ellipse(ix, iy - ry * 0.08, pr, ry * 0.44 * ex.pupil));
  // hard lid shadow band under the lash line
  const sh = h * 0.2;
  x.fillStyle = css(mix(IT.deep, [70, 50, 110], 0.5), 0.38);
  x.fill(spline([[O[0] - 1, O[1] - 2, 0], [U1[0], U1[1] - 2], [U2[0], U2[1] - 2], [U3[0], U3[1] - 2], [I[0] + 1, I[1] - 2, 0], [I[0], I[1] + sh * 0.5, 0], [U3[0], U3[1] + sh], [U2[0], U2[1] + sh * 1.1], [U1[0], U1[1] + sh], [O[0], O[1] + sh * 0.4, 0]]));
  // catch lights (light from the upper left in world space)
  const hl = dir === 1 ? -1 : 1;
  x.fillStyle = '#ffffff';
  x.fill(ellipse(ix + rx * 0.36 * hl, iy - ry * 0.3, rx * 0.4, ry * 0.27, 0.35 * hl));
  x.fill(ellipse(ix - rx * 0.4 * hl, iy + ry * 0.42, Math.max(0.5, rx * 0.17), Math.max(0.5, rx * 0.17)));
  if (M.irisV === 2) twinkle(x, ix - rx * 0.05 * hl, iy + ry * 0.55, Math.max(0.9, rx * 0.3), [255, 255, 255], 0.9);
  else { x.fillStyle = 'rgba(255,255,255,0.7)'; x.fill(ellipse(ix + rx * 0.05 * hl, iy + ry * 0.12, Math.max(0.35, rx * 0.09), Math.max(0.35, rx * 0.09))); }
  x.restore();
  // line art: heavy upper lash with an outer flick, short lower lash
  const lashC = mix(M.hairT.deep, [14, 6, 20], 0.75);
  const lw = (M.fem ? 2.7 : 2.2) * Math.max(1, P.px * 0.7);
  const wingL = M.fem ? 2.6 : 1.4;
  const wing: V = [O[0] - wingL, O[1] - (M.fem ? 1.8 : 0.8) - lift * 0.25];
  x.fillStyle = css(lashC);
  x.fill(taper([wing, [O[0] + 0.4, O[1] - 0.2], U1, U2, U3, [I[0] + 0.3, I[1] - 0.2]], lw, lw * 0.4));
  if (M.fem || M.lashV === 1) {
    x.fill(taper([[O[0] + 0.8, O[1] - 0.6], [O[0] - 1.6, O[1] - 3]], 1.2, 0.2));
    x.fill(taper([[U1[0] - 0.2, U1[1] - 0.2], [U1[0] - 2.2, U1[1] - 2.4]], 1.1, 0.2));
  }
  if (M.lashV === 2 && !M.fem) x.fill(taper([[O[0] - 0.4, O[1] - 0.2], [O[0] + 0.6, O[1] + 1.8]], 1, 0.3));
  // lower lash: a short dark stroke at the outer corner + a soft line under the iris
  x.fill(taper([[O[0] + 0.3, O[1] + 0.5], L3, [L2[0] - w * 0.06, L2[1] + 0.1]], Math.max(0.9, P.px * 1.1), 0.25));
  x.globalAlpha = 0.45;
  x.fill(taper([[L2[0] - w * 0.06, L2[1] + 0.1], L1], Math.max(0.5, P.px * 0.7), 0.2));
  x.globalAlpha = 1;
  // double-lid crease
  if (ex.lid < 0.3 && k > 0.9) {
    x.strokeStyle = css(mix(M.skin.deep, lashC, 0.3), 0.6); x.lineWidth = Math.max(0.35, P.px * 0.5); x.lineCap = 'round';
    x.stroke(spline([[U1[0] - 0.8, U1[1] - 1.9], [U2[0], U2[1] - 1.9], [U3[0] + 0.4, U3[1] - 1.4]], false));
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
  const mx = 6.4, my = 22.6;
  const lip = mix(M.skin.deep, [90, 20, 40], 0.55);
  const inside = mix([150, 40, 56], M.skin.deep, 0.15);
  const ks = 0.66;
  const lw = Math.max(0.55, P.px * 0.85) / ks;
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  x.translate(mx, my); x.scale(ks, ks); x.translate(-mx, -my);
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
    x.fill(spline([[8, 17], [10.6, 16.8], [9.3, 18.4]]));
    return;
  }
  // chibi nose: a tiny shadow tick + a dot of light
  x.save(); x.lineCap = 'round';
  x.strokeStyle = css(mix(M.skin.deep, [120, 50, 60], 0.2), 0.8); x.lineWidth = Math.max(0.5, P.px * 0.75);
  x.beginPath(); x.moveTo(10.2, 16.4); x.quadraticCurveTo(10.6, 17.6, 9.4, 18); x.stroke();
  x.fillStyle = 'rgba(255,255,255,0.55)'; x.fill(ellipse(8.9, 16.6, 0.5, 0.6));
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
        x.beginPath(); x.moveTo(-17.6, 18.4 + i * 1.9); x.lineTo(-12.4, 19.2 + i * 1.5); x.stroke();
        x.beginPath(); x.moveTo(15, 19.2 + i * 1.5); x.lineTo(18.6, 18.4 + i * 1.9); x.stroke();
      }
      break;
    }
    case 'freckles': {
      x.fillStyle = css(mix(M.skin.deep, [150, 70, 40], 0.4), 0.7);
      const pts = [[-13, 19.4], [-10.5, 20.8], [-8, 19.6], [-11.6, 22], [-6.8, 21.2], [13.4, 19.6], [15.2, 20.8], [16.8, 19.4], [14.4, 22]];
      for (const [a, b] of pts) x.fill(ellipse(a, b, 0.45, 0.4));
      break;
    }
    case 'blush': {
      const c: RGB = M.creature ? [232, 56, 48] : [255, 96, 120];
      if (M.creature) { x.fillStyle = css(c, 0.95); x.fill(ellipse(-12, 20.5, 4.4, 3.6)); x.fill(ellipse(17, 20.5, 2.4, 3.2)); }
      else {
        x.fillStyle = css(c, 0.4); x.fill(ellipse(-11.5, 20.6, 4.2, 2.2)); x.fill(ellipse(15.6, 20.6, 2.6, 1.8));
        x.strokeStyle = css(mix(c, [180, 40, 60], 0.4), 0.6); x.lineWidth = L * 0.8;
        for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-14 + i * 2, 21.4); x.lineTo(-13 + i * 2, 19.6); x.stroke(); }
      }
      break;
    }
    case 'stripes': {
      x.fillStyle = css(mix(M.hairT.deep, [30, 10, 20], 0.5), 0.9);
      for (let i = 0; i < 2; i++) {
        x.fill(taper([[-20.2, 18 + i * 3.6], [-17, 18.6 + i * 3.2], [-13.6, 19.6 + i * 2.6]], 2.2, 0.2));
        x.fill(taper([[19.6, 18 + i * 3.6], [17.6, 18.6 + i * 3.2], [15.6, 19.6 + i * 2.6]], 1.8, 0.2));
      }
      x.fill(taper([[0, -9], [2, -5], [3.5, -2.5]], 2, 0.2));
      break;
    }
    case 'tattoo': {
      const tc = mix(M.trim.base, M.glow, 0.4); x.strokeStyle = css(tc, 0.95); x.lineWidth = L * 1.6;
      x.stroke(spline([[-15.5, 19], [-12.5, 22.2], [-8.2, 22], [-6.8, 20.4]], false));
      x.lineWidth = L * 1.2; x.stroke(spline([[-14, 24], [-11, 24.8], [-9, 23.8]], false));
      x.fillStyle = css(tc, 0.95); x.fill(ellipse(-6.6, 20, 0.9, 0.9));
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
      x.stroke(spline([[-19.5, -3], [0, -5], [8, 4.5]], false));
      x.stroke(spline([[17.8, 7], [19.4, 6.6], [20.6, 5.6]], false));
      const p = spline([[7.4, 5], [13, 3.4], [18.2, 6], [18, 14.6], [13.4, 18.6], [8, 15.6]]);
      P.part([p], css(c), [10, 6, 14], (s) => { s.fillStyle = css([255, 255, 255], 0.14); s.fill(ellipse(11.4, 7.4, 2.6, 1.4)); });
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
    // soft key light on the near cheek, then hard cel shapes
    s.fillStyle = radGrad(s, -8, 6, 2, 22, [[0, S.hi, 0.4], [1, S.hi, 0]]); s.fillRect(-30, -30, 60, 70);
    const shade = mix(S.lo, [236, 120, 130], 0.12);
    s.fillStyle = css(shade, 0.85);
    s.fill(spline([[19.8, -4], [16.6, 4], [17.4, 11], [16.6, 17.6], [12.6, 23.4], [7.2, 27.8, 0], [12, 31], [24, 22], [24, -2]]));
    // blush (soft, MapleStory-pink)
    const bc: RGB = [255, 116, 132];
    s.fillStyle = radGrad(s, -11.4, 20.2, 0, 5.4, [[0, bc, 0.42], [0.6, bc, 0.2], [1, bc, 0]]); s.fillRect(-18, 13, 14, 14);
    s.fillStyle = radGrad(s, 15.4, 20.2, 0, 3.6, [[0, bc, 0.36], [1, bc, 0]]); s.fillRect(11, 15, 9, 10);
    // cast shadows (fringe, brims): hard edged
    s.save(); s.translate(0.9, 2.6); s.fillStyle = css(mix(shade, S.deep, 0.3), 0.9);
    for (const c of casters) s.fill(c);
    s.restore();
    if (M.hair === 'bald') {
      s.fillStyle = 'rgba(255,255,255,0.55)';
      s.fill(ellipse(-6, -12, 6, 3.4, -0.5));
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

/** Valleys between neighbouring lock tips (closest point to the crown between two tips). */
function valleysOf(shapes: V[][], cx: number, cy: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const s of shapes) {
    const tipIdx: number[] = [];
    s.forEach((p, i) => { if (p[2] === 0) tipIdx.push(i); });
    for (let j = 0; j < tipIdx.length - 1; j++) {
      let best = -1, bd = 1e9;
      for (let i = tipIdx[j] + 1; i < tipIdx[j + 1]; i++) { const d = Math.hypot(s[i][0] - cx, s[i][1] - cy); if (d < bd) { bd = d; best = i; } }
      if (best < 0) continue;
      const a = s[tipIdx[j]], b = s[tipIdx[j + 1]];
      const tipD = (Math.hypot(a[0] - cx, a[1] - cy) + Math.hypot(b[0] - cx, b[1] - cy)) / 2;
      if (tipD - bd < 3.4) continue; // not a real notch
      out.push([s[best][0], s[best][1], bd, tipD - bd]);
    }
  }
  return out;
}

const SMOOTH = new Set(['short', 'long', 'ponytail', 'bob', 'twintails', 'sideswept', 'bun', 'slick', 'undercut', 'braid', 'hime', 'topknot', 'shaggy', 'pigtails', 'waves']);

/**
 * Cel-shaded hair: flat base, hard shadow crescents on the lower/right edge of
 * every lock (the silhouette offset), dark notches running up from the valleys
 * between locks, glossy slivers and a crisp toothed angel ring.
 */
function hairShade(s: Ctx2, P: Painter, M: Model, shapes: V[][], kind: 'back' | 'front', H: HairShape, paths: Path2D[]) {
  const T = M.hairT;
  const cx = -1, cy = kind === 'back' ? -2 : -7;
  // cel shadow colours: darker, cooler, slightly purple (never muddy green on blond hair)
  const b = T.base;
  const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
  const lo = mix(mul(b, 0.74), [96, 60, 150], 0.16), deep = mix(mul(b, 0.5), [50, 26, 80], 0.3);
  // gentle top-left light gradient under everything
  s.fillStyle = linGrad(s, -22, -26, 20, 26, [[0, T.hi, 0.35], [0.5, T.base, 0], [1, T.lo, 0.3]]);
  s.fillRect(-60, -70, 120, 140);
  // hard edge shadow: everything not covered by the up-left shifted silhouette
  s.save();
  s.globalCompositeOperation = 'source-atop';
  const sh = new Path2D();
  sh.rect(-80, -90, 160, 180);
  for (const p of paths) sh.addPath(p, new DOMMatrix([1, 0, 0, 1, -1.3, -2.1]));
  s.fillStyle = css(kind === 'back' ? deep : lo, 0.95);
  s.fill(sh, 'evenodd');
  s.restore();
  if (kind === 'back') { s.fillStyle = css(deep, 0.35); s.fillRect(-60, -70, 120, 140); }
  // lock separation: dark wedges running from each valley toward the crown
  for (const [vx, vy, d, depth] of valleysOf(shapes, cx, cy)) {
    const dx = (cx - vx) / d, dy = (cy - vy) / d;
    const L = Math.min(d * 0.5, 6 + depth * 0.9, 15);
    const bend = 1.2;
    const mx = vx + dx * L * 0.5 - dy * bend, my = vy + dy * L * 0.5 + dx * bend;
    s.fillStyle = css(deep, 0.85);
    s.fill(taper([[vx - dx * 0.6, vy - dy * 0.6], [mx, my], [vx + dx * L, vy + dy * L]], 1.9, 0.1));
  }
  const tips = tipsOf(shapes);
  // glossy slivers along each lock, toward its tip
  if (kind === 'front') for (const [tx, ty] of tips) {
    const dx = cx - tx, dy = cy - ty, d = Math.hypot(dx, dy) || 1;
    if (d < 8) continue;
    const ux = dx / d, uy = dy / d;
    const a: V = [tx + ux * d * 0.2 - uy * 0.7, ty + uy * d * 0.2 + ux * 0.7];
    const b: V = [tx + ux * d * 0.38 - uy * 1.3, ty + uy * d * 0.38 + ux * 1.3];
    const c: V = [tx + ux * d * 0.55 - uy * 1.1, ty + uy * d * 0.55 + ux * 1.1];
    s.fillStyle = css(mix(T.hi, [255, 255, 255], 0.25), H.top < -30 ? 0.6 : 0.4);
    s.fill(taper([a, b, c], 1.6, 0.3));
  }
  // flow lines from the crown outward (smooth styles)
  if (kind === 'front' && SMOOTH.has(M.hair)) {
    s.fillStyle = css(deep, 0.5);
    for (let i = 0; i < 8; i++) {
      const a = (200 + i * 19) * Math.PI / 180;
      s.fill(taper([[-1 + Math.cos(a) * 8, -8 + Math.sin(a) * 8], [-1 + Math.cos(a + 0.2) * 15, -8 + Math.sin(a + 0.2) * 15], [-1 + Math.cos(a + 0.08) * 22, -8 + Math.sin(a + 0.08) * 22]], 0.2, 1.1));
    }
  }
  if (kind === 'front' && M.hair !== 'afro' && !H.curls) {
    // angel ring: crisp sheen band across the crown with a toothed lower edge
    const ring = new Path2D();
    const r0 = H.top < -40 ? 19 : H.top < -30 ? 18.5 : 17, r1 = r0 - 3.4;
    const a0 = 205, a1 = 300, n = 10;
    for (let i = 0; i <= n; i++) {
      const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
      const px = Math.cos(a) * r0 - 2, py = Math.sin(a) * r0 * 0.9 - 3;
      if (i === 0) ring.moveTo(px, py); else ring.lineTo(px, py);
    }
    for (let i = n; i >= 0; i--) {
      const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
      const t = Math.sin(i / n * Math.PI);
      const rr = (i % 2 ? r1 - 2.2 * t : r1) + (1 - t) * 2.4;
      ring.lineTo(Math.cos(a) * rr - 2, Math.sin(a) * rr * 0.9 - 3);
    }
    ring.closePath();
    s.fillStyle = css(mix(T.hi, [255, 255, 255], 0.3), 0.7); s.fill(ring);
  }
  if (H.curls) {
    const R = M.R;
    for (let i = 0; i < 18; i++) {
      const a = R() * Math.PI * 2, r = 8 + R() * 18;
      const ccx = Math.cos(a) * r - 2, ccy = Math.sin(a) * r * 0.9 - 8;
      s.fillStyle = css(deep, 0.7); s.fill(taper([[ccx - 1.8, ccy - 0.4], [ccx, ccy + 1.3], [ccx + 1.8, ccy - 0.4]], 0.3, 0.9));
      s.fillStyle = css(mix(T.hi, [255, 255, 255], 0.2), 0.5); s.fill(ellipse(ccx - 0.4, ccy - 1, 1.1, 0.6, -0.4));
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
  P.part(paths, css(T.base), T.ink, (s) => hairShade(s, P, M, shapes, kind, H, paths));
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
