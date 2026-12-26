// Shoulders, outfit, collar, emblem, accessories and weapon hints (portrait units).
import { CUT_SPEC } from '../wear/garments';
import { paintCut, paintWearBack, paintWearProp } from './wear';
import type { Model } from './model';
import { Painter, Ctx2, V, spline, ellipse, lock, tone, Tone, css, mix, linGrad, radGrad, glowDot, twinkle } from './paint';
import { RGB } from '../core/color';

export const CX = 52;            // chest centre x
const NECK_Y = 77;

function torsoPts(M: Model, inset = 0): V[] {
  const W = M.shoulder - inset, Wf = M.shoulder * 0.9 - inset;
  return [[CX - 8, NECK_Y - 1], [CX - W + 9, 82.6 + inset * 0.3], [CX - W + 1.5, 87.4], [CX - W - 1.5, 95.5], [CX - W - 2.5, 124, 0], [CX + Wf + 2.5, 124, 0],
    [CX + Wf + 1, 95], [CX + Wf - 1.8, 86.8], [CX + Wf - 8.5, 81.6 + inset * 0.3], [CX + 9, NECK_Y - 1.5]];
}
export const torsoPath = (M: Model, inset = 0) => spline(torsoPts(M, inset));

function fabricShade(s: Ctx2, M: Model, T: Tone) {
  const W = M.shoulder;
  s.fillStyle = linGrad(s, CX - W, 78, CX + W, 104, [[0, T.hi, 0.45], [0.45, T.base, 0], [1, T.deep, 0.55]]); s.fillRect(0, 60, 100, 70);
  // shoulder tops catch the light
  s.fillStyle = radGrad(s, CX - W + 8, 84, 0, 10, [[0, T.hi, 0.5], [1, T.hi, 0]]); s.fillRect(CX - W - 4, 74, 24, 22);
  s.fillStyle = radGrad(s, CX + W * 0.9 - 8, 83, 0, 8, [[0, T.hi, 0.25], [1, T.hi, 0]]); s.fillRect(CX + W - 20, 74, 22, 22);
  // under-chin shadow on the chest
  s.fillStyle = radGrad(s, CX + 2, NECK_Y + 1, 0, 12, [[0, T.deep, 0.55], [1, T.deep, 0]]); s.fillRect(CX - 14, 70, 30, 24);
  // fold lines
  s.strokeStyle = css(T.lo, 0.6); s.lineWidth = 0.55; s.lineCap = 'round';
  s.beginPath(); s.moveTo(CX - W + 9, 92); s.quadraticCurveTo(CX - W + 13, 97, CX - W + 12, 104); s.stroke();
  s.beginPath(); s.moveTo(CX + W * 0.9 - 8, 92); s.quadraticCurveTo(CX + W * 0.9 - 11, 98, CX + W * 0.9 - 10, 104); s.stroke();
}

function trimLine(P: Painter, M: Model, path: Path2D, w = 1.2) {
  const x = P.x;
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = css(M.trim.ink); x.lineWidth = w + P.lw * 1.2; x.stroke(path);
  x.strokeStyle = css(M.trim.base); x.lineWidth = w; x.stroke(path);
  x.strokeStyle = css(M.trim.hi, 0.6); x.lineWidth = w * 0.35; x.translate(-0.2, -0.25); x.stroke(path);
  x.restore();
}

// ------------------------------------------------------------- emblem
function emblemGlyph(x: Ctx2, kind: string, cx: number, cy: number, r: number, c: RGB, M: Model) {
  x.save(); x.fillStyle = css(c); x.strokeStyle = css(c); x.lineWidth = r * 0.22; x.lineCap = 'round'; x.lineJoin = 'round';
  switch (kind) {
    case 'circle': x.beginPath(); x.arc(cx, cy, r * 0.55, 0, Math.PI * 2); x.stroke(); x.fill(ellipse(cx, cy, r * 0.18, r * 0.18)); break;
    case 'star': {
      const p = new Path2D();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.32 : r * 0.78; i ? p.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : p.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      p.closePath(); x.fill(p); break;
    }
    case 'bolt': x.fill(spline([[cx + r * 0.2, cy - r * 0.8, 0], [cx - r * 0.45, cy + r * 0.1, 0], [cx, cy + r * 0.1, 0], [cx - r * 0.2, cy + r * 0.8, 0], [cx + r * 0.45, cy - r * 0.15, 0], [cx, cy - r * 0.15, 0]])); break;
    case 'leaf': x.fill(spline([[cx - r * 0.6, cy + r * 0.6, 0], [cx - r * 0.5, cy - r * 0.3], [cx + r * 0.6, cy - r * 0.65, 0], [cx + r * 0.3, cy + r * 0.4]])); x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = r * 0.08; x.beginPath(); x.moveTo(cx - r * 0.5, cy + r * 0.5); x.lineTo(cx + r * 0.4, cy - r * 0.45); x.stroke(); break;
    case 'flame': x.fill(spline([[cx, cy + r * 0.75], [cx - r * 0.55, cy + r * 0.2], [cx - r * 0.2, cy - r * 0.3], [cx - r * 0.05, cy - r * 0.85, 0], [cx + r * 0.25, cy - r * 0.2], [cx + r * 0.55, cy + r * 0.25]])); break;
    case 'wave': x.beginPath(); x.moveTo(cx - r * 0.7, cy + r * 0.2); x.bezierCurveTo(cx - r * 0.35, cy - r * 0.6, cx, cy + r * 0.6, cx + r * 0.25, cy - r * 0.1); x.quadraticCurveTo(cx + r * 0.5, cy - r * 0.6, cx + r * 0.7, cy - r * 0.2); x.stroke(); break;
    case 'number': x.font = `bold ${r * 1.4}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String((M.seed % 99) + 1), cx, cy + r * 0.08); break;
    case 'sigil': x.beginPath(); x.moveTo(cx, cy - r * 0.7); x.lineTo(cx + r * 0.62, cy + r * 0.45); x.lineTo(cx - r * 0.62, cy + r * 0.45); x.closePath(); x.stroke(); x.beginPath(); x.arc(cx, cy + r * 0.05, r * 0.25, 0, Math.PI * 2); x.stroke(); break;
    case 'crest': x.fill(spline([[cx - r * 0.55, cy - r * 0.6, 0], [cx + r * 0.55, cy - r * 0.6, 0], [cx + r * 0.5, cy + r * 0.1], [cx, cy + r * 0.75, 0], [cx - r * 0.5, cy + r * 0.1]])); break;
  }
  x.restore();
}

function paintEmblem(P: Painter, M: Model, cx: number, cy: number, r: number) {
  const em = M.st.emblem;
  if (!em || em === 'none') return;
  const bg = M.app.outfit === 'gi' ? tone([246, 242, 232]) : M.trim;
  const glyph: RGB = M.app.outfit === 'gi' ? M.sec.base : mix(M.trim.deep, [20, 12, 28], 0.4);
  if (em === 'number') { emblemGlyph(P.x, em, cx, cy, r * 1.2, mix(M.trim.base, [255, 255, 255], 0.2), M); return; }
  const disc = em === 'crest' ? spline([[cx - r, cy - r, 0], [cx + r, cy - r, 0], [cx + r * 0.9, cy + r * 0.2], [cx, cy + r * 1.25, 0], [cx - r * 0.9, cy + r * 0.2]]) : ellipse(cx, cy, r * 0.92, r);
  P.part([disc], css(bg.base), bg.ink, (s) => { s.fillStyle = linGrad(s, cx - r, cy - r, cx + r, cy + r, [[0, bg.hi, 0.7], [1, bg.lo, 0.6]]); s.fillRect(cx - r, cy - r, r * 2, r * 2.4); }, { lw: 0.7 });
  emblemGlyph(P.x, em, cx, cy, r * 0.85, glyph, M);
}

// ------------------------------------------------------------- back layer
export function paintBodyBack(P: Painter, M: Model) {
  const a = M.app;
  if (a.accessory === 'wings') paintWings(P, M);
  if (a.accessory === 'tail') paintTail(P, M);
  if (M.st.back) paintWearBack(P, M);
  if (!M.st.prop) paintWeaponBack(P, M);
  if (a.accessory === 'cape') {
    const C = M.sec;
    const W = M.shoulder;
    P.part([spline([[CX - 9, 66], [CX - W - 4, 80], [CX - W - 9, 124, 0], [CX + W + 7, 124, 0], [CX + W * 0.9 + 2, 80], [CX + 10, 64]])], css(C.base), C.ink, (s) => {
      s.fillStyle = css(C.deep, 0.5); s.fillRect(0, 60, 100, 70);
      s.fillStyle = linGrad(s, 0, 60, 0, 80, [[0, C.hi, 0.4], [1, C.hi, 0]]); s.fillRect(0, 60, 100, 30);
    });
  }
  if (a.accessory === 'scarf') {
    const C = M.acc;
    P.part([spline([...lock(CX - 10, 76, CX - 34, 72, 7, 0.25, 0).slice(0, 3), [CX - 30, 80], [CX - 12, 81]])], css(C.base), C.ink, (s) => { s.fillStyle = css(C.deep, 0.35); s.fillRect(0, 60, 100, 40); });
  }
}

function paintWings(P: Painter, M: Model) {
  const bat = M.look.elements.some((e) => e === 'dark' || e === 'void') || M.head === 'horns' || M.app.style?.pattern === 'scales';
  const T = bat ? tone(mix(M.prim.deep, [40, 20, 50], 0.5)) : tone(mix([244, 242, 250], M.glow, 0.25), 0.8);
  const wing = (side: 1 | -1) => {
    const bx = CX + side * (M.shoulder * 0.55), by = 82;
    const pts: V[] = [[bx, by + 4]];
    const tips = side === -1 ? [[4, 46], [2, 60], [6, 72], [12, 82]] : [[96, 46], [99, 58], [96, 70]];
    if (bat) {
      pts.push([bx + side * 6, by - 24], [tips[0][0], tips[0][1], 0]);
      for (let i = 1; i < tips.length; i++) { pts.push([(tips[i - 1][0] + tips[i][0]) / 2 + side * -5, (tips[i - 1][1] + tips[i][1]) / 2, 0.8], [tips[i][0], tips[i][1], 0]); }
    } else {
      pts.push([bx + side * 3, by - 22], [tips[0][0], tips[0][1], 0]);
      for (let i = 1; i < tips.length; i++) pts.push([tips[i][0] + side * -3, tips[i][1] - 4], [tips[i][0], tips[i][1], 0]);
    }
    pts.push([bx + side * 4, by + 8]);
    P.part([spline(pts)], css(T.base), T.ink, (s) => {
      s.fillStyle = linGrad(s, bx, by, bx + side * 40, by - 30, [[0, T.lo, 0.6], [1, T.hi, 0.3]]); s.fillRect(0, 30, 100, 70);
      s.strokeStyle = css(T.lo, 0.8); s.lineWidth = 0.5;
      for (const [tx, ty] of tips) { s.beginPath(); s.moveTo(bx + side * 3, by - 4); s.quadraticCurveTo((bx + tx) / 2, (by + ty) / 2 - 6, tx, ty); s.stroke(); }
    });
  };
  wing(1); wing(-1);
}

function paintTail(P: Painter, M: Model) {
  const T = M.creature ? M.skin : M.hairT;
  const zig = M.look.elements.includes('lightning');
  const p = zig
    ? spline([[16, 124, 0], [10, 88, 0], [18, 84, 0], [8, 66, 0], [20, 62, 0], [12, 44, 0], [30, 52, 0], [24, 60, 0], [32, 70, 0], [22, 74, 0], [26, 88, 0], [24, 124, 0]])
    : spline([[18, 124], [9, 88], [7, 70], [12, 56, 0], [20, 64], [22, 80], [28, 124]]);
  P.part([p], css(T.base), T.ink, (s) => {
    s.fillStyle = linGrad(s, 6, 50, 28, 100, [[0, T.hi, 0.5], [1, T.deep, 0.6]]); s.fillRect(0, 40, 40, 70);
    if (!zig) { s.fillStyle = css([250, 248, 240], 0.95); s.fill(ellipse(12, 58, 6, 7)); }
    else { s.fillStyle = css(mix(T.deep, [90, 50, 30], 0.5), 0.9); s.fillRect(0, 90, 40, 20); }
  });
}

function paintWeaponBack(P: Painter, M: Model) {
  const w = M.app.weapon;
  const wood = tone([140, 94, 58]);
  const metal = M.metal;
  if (w === 'staff') {
    P.part([spline([[83.6, 126, 0], [82.2, 44, 0], [84.6, 44, 0], [86.2, 126, 0]])], css(wood.base), wood.ink, (s) => { s.fillStyle = css(wood.hi, 0.6); s.fillRect(82, 40, 1, 70); });
    P.part([spline([[79, 46], [80, 36], [83.4, 32, 0], [87, 36], [88, 46], [83.4, 42]])], css(M.gold.base), M.gold.ink);
    glowDot(P.x, 83.4, 38, 9, M.glow, 0.7);
    P.part([ellipse(83.4, 38.5, 3.4, 3.4)], css(mix(M.glow, [255, 255, 255], 0.3)), M.acc.ink, (s) => { s.fillStyle = css(M.acc.base, 0.5); s.fill(ellipse(84.4, 39.6, 3, 3)); s.fillStyle = '#fff'; s.fill(ellipse(82.4, 37.4, 1, 1)); });
  } else if (w === 'sword') {
    P.part([spline([[19, 63, 0], [21.8, 61, 0], [31, 76, 0], [28.2, 78, 0]])], css(M.sec.deep), M.sec.ink, (s) => { s.strokeStyle = css(M.sec.hi, 0.5); s.lineWidth = 0.6; for (let i = 0; i < 5; i++) { s.beginPath(); s.moveTo(21 + i * 1.8, 64 + i * 2.8); s.lineTo(23.4 + i * 1.8, 63 + i * 2.8); s.stroke(); } });
    P.part([spline([[23.4, 80.6, 0], [35.4, 72, 0], [36.6, 74, 0], [24.6, 82.6, 0]])], css(M.gold.base), M.gold.ink);
    P.part([ellipse(18.6, 61.6, 2.4, 2.4)], css(M.gold.base), M.gold.ink);
  } else if (w === 'scythe') {
    P.part([spline([[88, 126, 0], [78.8, 36, 0], [81.2, 35.6, 0], [90.6, 126, 0]])], css(mix(wood.base, [50, 40, 60], 0.5)), wood.ink);
    P.part([spline([[78, 38, 0], [92, 30], [100, 38, 0], [90, 34], [80, 42, 0]])], css(metal.base), metal.ink, (s) => { s.fillStyle = css(metal.hi, 0.7); s.fill(spline([[80, 38], [92, 31.6], [99, 37.4, 0], [90, 33]])); });
  } else if (w === 'bow') {
    const b = spline([[24, 52, 0], [10, 72], [12, 100], [20, 126, 0], [15, 100], [13, 74]]);
    P.part([b], css(wood.base), wood.ink, (s) => { s.fillStyle = css(wood.hi, 0.5); s.fillRect(8, 50, 6, 60); });
    P.line(spline([[24, 52], [21, 126]], false), [230, 226, 210], 0.4);
  } else if (w === 'hammer') {
    P.part([spline([[84, 126, 0], [80.4, 54, 0], [83, 53.6, 0], [86.6, 126, 0]])], css(wood.base), wood.ink);
    P.part([spline([[71, 46, 0], [92, 42, 0], [94, 58, 0], [73, 62, 0]])], css(metal.base), metal.ink, (s) => { s.fillStyle = linGrad(s, 70, 44, 94, 60, [[0, metal.hi, 0.8], [1, metal.deep, 0.6]]); s.fillRect(68, 40, 30, 24); s.fillStyle = css(M.trim.base); s.fillRect(81, 40, 3, 24); });
  } else if (w === 'pan') {
    P.part([spline([[86, 124, 0], [84.6, 70, 0], [87.6, 70, 0], [89, 124, 0]])], css([60, 40, 34]), [24, 14, 20]);
    P.part([ellipse(86, 58, 12, 11)], css([60, 60, 70]), [20, 16, 26], (s) => { s.fillStyle = radGrad(s, 84, 56, 0, 11, [[0, [120, 120, 132]], [0.8, [40, 40, 50]], [1, [80, 80, 90]]]); s.fill(ellipse(86, 58, 12, 11)); });
  }
}

// ------------------------------------------------------------- torso
export function paintTorso(P: Painter, M: Model) {
  const a = M.app;
  const o = a.outfit;
  const st = M.st;
  const W = M.shoulder;
  const S = M.skin;
  if (st.cut) {
    const T = torsoPath(M), spec = CUT_SPEC[st.cut], arm = spec.arm === 'sec' ? M.sec : spec.arm ? tone(mix(M.sec.base, [244, 238, 226], 0.78)) : M.prim;
    const bareArm = st.sleeves === 'none' || st.sleeves === 'torn' || st.cut === 'tank' || st.cut === 'sundress' || st.cut === 'toga';
    P.part([T], css(M.prim.base), M.prim.ink, (s) => fabricShade(s, M, M.prim));
    paintCut(P, M, T);
    if (bareArm || arm !== M.prim) {
      const C = bareArm ? S : arm;
      for (const sd of [-1, 1]) { const bx = sd < 0 ? CX - W : CX + W * 0.9; P.x.save(); P.x.clip(T); P.part([spline([[bx - sd * 10, 79], [bx - sd * 9, 124, 0], [bx + sd * 6, 124, 0], [bx + sd * 6, 79, 0]])], css(C.base), C.ink, (s) => fabricShade(s, M, C), { lw: 0.6 }); P.x.restore(); }
    } else paintSleeveHems(P, M, false);
    if (st.emblem !== 'none' && ['tee', 'hoodie', 'bodysuit', 'tank', 'sweater', 'costume'].includes(st.cut)) paintEmblem(P, M, CX + 1, 97, 4);
    return;
  }
  const bare = st.sleeves === 'none' || st.sleeves === 'torn' || o === 'vest' && st.sleeves !== 'long';
  const main = o === 'armor' ? tone(mix(M.metal.base, M.prim.base, 0.35), 1.2) : o === 'fur' ? tone(mix(M.sec.base, [180, 150, 120], 0.3)) : M.prim;
  // undershirt / skin silhouette first
  if (bare) {
    P.part([torsoPath(M)], css(S.base), S.ink, (s) => {
      fabricShade(s, M, S);
      s.strokeStyle = css(S.lo, 0.7); s.lineWidth = 0.6;
      s.beginPath(); s.moveTo(CX - W + 6, 92); s.quadraticCurveTo(CX - W + 9, 98, CX - W + 8, 124); s.stroke();
    });
  }
  // garment
  const garment = bare ? spline(st.sleeves === 'torn'
    ? [[CX - 8, NECK_Y - 1], [CX - W + 11, 82], [CX - W + 7, 86, 0], [CX - W + 9.5, 88.5, 0], [CX - W + 6.5, 92, 0], [CX - W + 10.5, 96, 0], [CX - W + 9, 124, 0],
      [CX + W * 0.9 - 7, 124, 0], [CX + W * 0.9 - 8.5, 96, 0], [CX + W * 0.9 - 5, 92, 0], [CX + W * 0.9 - 8, 87, 0], [CX + W * 0.9 - 8.5, 81.5], [CX + 9, NECK_Y - 1.5]]
    : [[CX - 8, NECK_Y - 1], [CX - W + 12, 81.6], [CX - W + 11, 90], [CX - W + 12.5, 98], [CX - W + 12, 124, 0], [CX + W * 0.9 - 10, 124, 0], [CX + W * 0.9 - 10.5, 97], [CX + W * 0.9 - 9.5, 88], [CX + W * 0.9 - 10, 81], [CX + 9, NECK_Y - 1.5]])
    : torsoPath(M);
  P.part([garment], css(main.base), main.ink, (s) => {
    fabricShade(s, M, main);
    if (o === 'jersey') {
      s.fillStyle = css(M.trim.base); // shoulder stripes
      s.fill(spline([[CX - W + 5, 84], [CX - W + 9, 82, 0], [CX - W + 5, 124, 0], [CX - W + 1, 124, 0]]));
      s.fill(spline([[CX + W * 0.9 - 6, 82], [CX + W * 0.9 - 3, 84, 0], [CX + W * 0.9 + 2, 124, 0], [CX + W * 0.9 - 2, 124, 0]]));
    }
    if (o === 'armor') {
      s.strokeStyle = css(main.hi, 0.8); s.lineWidth = 0.7;
      s.beginPath(); s.moveTo(CX + 1, 84); s.lineTo(CX + 1.5, 124); s.stroke();
      s.fillStyle = linGrad(s, CX - 10, 0, CX + 12, 0, [[0, main.hi, 0.35], [0.5, main.hi, 0], [1, main.deep, 0.3]]); s.fillRect(CX - 20, 80, 40, 30);
    }
    if (o === 'fur') {
      s.fillStyle = css(main.lo, 0.5);
      for (let i = 0; i < 26; i++) { const xx = CX - W + (i * 37 % (W * 2)), yy = 86 + (i * 13 % 18); s.fill(spline([[xx, yy], [xx + 1, yy + 3, 0], [xx + 2, yy]], true)); }
    }
  });
  // outfit details
  switch (o) {
    case 'gi': case 'robe': {
      const inner = o === 'gi' ? M.sec : M.sec;
      // undershirt V
      P.part([spline([[CX - 6, NECK_Y - 1], [CX + 8, NECK_Y - 1.5], [CX + 2, 96, 0]])], css(inner.base), inner.ink, (s) => { s.fillStyle = css(inner.deep, 0.4); s.fillRect(CX - 10, 70, 20, 10); }, { lw: 0.6 });
      // lapels (left over right)
      const lapR = spline([[CX + 7, NECK_Y - 2], [CX + 11, NECK_Y - 1], [CX + 4, 96, 0], [CX + 1.2, 95]]);
      const lapL = spline([[CX - 7.5, NECK_Y - 1.5], [CX - 3.5, NECK_Y - 1], [CX + 6, 92], [CX + 14, 124, 0], [CX + 8.5, 124, 0], [CX + 1, 94]]);
      const lt = o === 'gi' ? main : M.trim;
      P.part([lapR], css(lt.base), lt.ink, (s) => { s.fillStyle = css(lt.lo, 0.5); s.fillRect(0, 60, 100, 70); }, { lw: 0.7 });
      P.part([lapL], css(lt.base), lt.ink, (s) => { fabricShade(s, M, lt); s.fillStyle = css(lt.hi, 0.3); s.fillRect(CX - 10, 70, 8, 30); }, { lw: 0.7 });
      if (o === 'robe' && M.app.accessory !== 'cape' && M.app.accessory !== 'scarf') {
        const stole = M.acc;
        P.part([spline([[CX - 12, 79], [CX - 6, 79], [CX - 3, 124, 0], [CX - 10, 124, 0]]), spline([[CX + 11, 78], [CX + 16, 78.5], [CX + 19, 124, 0], [CX + 13, 124, 0]])], css(stole.base), stole.ink, (s) => { s.fillStyle = css(stole.deep, 0.3); s.fillRect(CX + 10, 70, 12, 40); });
        trimLine(P, M, spline([[CX - 11, 85], [CX - 4.5, 85]], false), 0.9);
        trimLine(P, M, spline([[CX + 12, 85], [CX + 17.5, 85]], false), 0.9);
      }
      break;
    }
    case 'jacket': {
      const shirt = tone(mix(M.sec.base, [236, 232, 224], 0.55));
      P.part([spline([[CX - 7, NECK_Y - 1], [CX + 8, NECK_Y - 1.5], [CX + 6, 124, 0], [CX - 4, 124, 0]])], css(shirt.base), shirt.ink, (s) => { s.fillStyle = css(shirt.lo, 0.5); s.fillRect(CX - 10, 70, 20, 12); }, { lw: 0.6 });
      P.part([spline([[CX - 9, NECK_Y - 3], [CX - 4, 78], [CX - 4.6, 124, 0], [CX - 9, 124, 0], [CX - 14, 88, 0]]), spline([[CX + 9.5, NECK_Y - 3.5], [CX + 5, 78], [CX + 6.2, 124, 0], [CX + 11, 124, 0], [CX + 16, 88, 0]])], css(main.base), main.ink, (s) => { fabricShade(s, M, main); }, { lw: 0.8 });
      trimLine(P, M, spline([[CX - 4.4, 80], [CX - 4.6, 124]], false), 0.7);
      break;
    }
    case 'vest': {
      const shirt = M.sec;
      if (!bare) P.part([spline([[CX - 7, NECK_Y - 1], [CX + 8, NECK_Y - 1.5], [CX + 5, 124, 0], [CX - 3, 124, 0]])], css(shirt.base), shirt.ink, undefined, { lw: 0.6 });
      else P.part([spline([[CX - 7, NECK_Y - 1], [CX + 8, NECK_Y - 1.5], [CX + 2, 98, 0]])], css(S.base), S.ink, (s) => { s.fillStyle = css(S.lo, 0.5); s.fillRect(CX - 10, 70, 20, 8); }, { lw: 0.6 });
      trimLine(P, M, spline([[CX - 7.5, NECK_Y - 0.5], [CX + 1, 98], [CX + 2, 124]], false), 0.9);
      trimLine(P, M, spline([[CX + 8.5, NECK_Y - 1], [CX + 3, 98]], false), 0.9);
      break;
    }
    case 'cloak': {
      trimLine(P, M, spline([[CX - 8, NECK_Y], [CX - 2, 124]], false), 0.9);
      trimLine(P, M, spline([[CX + 9, NECK_Y - 0.5], [CX + 6, 124]], false), 0.9);
      break;
    }
    case 'dress': {
      P.part([spline([[CX - 10, NECK_Y - 1], [CX + 1, 84], [CX + 11, NECK_Y - 1.5], [CX + 11, 79], [CX + 1, 88.5], [CX - 10.5, 79.5]])], css(S.base), S.ink, (s) => { s.fillStyle = css(S.lo, 0.45); s.fillRect(CX - 12, 76, 24, 4); }, { lw: 0.6 });
      trimLine(P, M, spline([[CX - 10.5, 80], [CX + 1, 88.5], [CX + 11.5, 79.5]], false), 1);
      if (!bare) {
        const puff = tone(mix(main.base, [255, 255, 255], 0.15));
        P.part([ellipse(CX - W + 1.5, 92, 5.6, 6, -0.5), ellipse(CX + W * 0.9 - 0.5, 91, 5, 5.6, 0.5)], css(puff.base), puff.ink, (s) => { s.fillStyle = linGrad(s, 0, 85, 0, 98, [[0, puff.hi, 0.6], [1, puff.deep, 0.5]]); s.fillRect(0, 80, 100, 20); s.strokeStyle = css(puff.lo, 0.8); s.lineWidth = 0.5; s.beginPath(); s.moveTo(CX - W - 1, 88); s.quadraticCurveTo(CX - W + 2, 92, CX - W + 1, 97); s.stroke(); });
      }
      break;
    }
    case 'apron': {
      const ap = tone([244, 240, 232], 0.8);
      P.part([spline([[CX - 9, 86], [CX + 11, 85.5], [CX + 12, 124, 0], [CX - 10, 124, 0]])], css(ap.base), ap.ink, (s) => { s.fillStyle = css(ap.lo, 0.5); s.fillRect(CX + 4, 84, 10, 24); });
      trimLine(P, M, spline([[CX - 8.5, 86], [CX - 12, NECK_Y + 3]], false), 0.9);
      trimLine(P, M, spline([[CX + 10.5, 85.5], [CX + 12, NECK_Y + 2]], false), 0.9);
      break;
    }
    case 'jersey': case 'fur': case 'armor': break;
  }
  if (o === 'armor') {
    const T = tone(mix(M.metal.base, M.prim.base, 0.5), 1.3);
    const pad = (side: 1 | -1) => {
      const bx = side === -1 ? CX - W + 3 : CX + W * 0.9 - 3;
      const s1 = side;
      return spline([[bx - s1 * 9, 80.5], [bx + s1 * 2, 78.5], [bx + s1 * 7.5, 85], [bx + s1 * 7.8, 95, 0], [bx - s1 * 2, 93.5], [bx - s1 * 10, 88]]);
    };
    for (const sd of [-1, 1] as const) {
      P.part([pad(sd)], css(T.base), T.ink, (s) => {
        const bx = sd === -1 ? CX - W + 3 : CX + W * 0.9 - 3;
        s.fillStyle = radGrad(s, bx - 2, 82, 0, 12, [[0, mix(T.hi, [255, 255, 255], 0.4), 0.9], [0.4, T.base, 0], [1, T.deep, 0.7]]); s.fillRect(bx - 14, 74, 28, 24);
        s.strokeStyle = css(M.trim.base); s.lineWidth = 0.9; s.stroke(spline([[bx - sd * 9, 87.4], [bx + sd * 1, 91.6], [bx + sd * 7.2, 93.4]], false));
      });
    }
  }
  if (st.pattern) paintCut(P, M, garment);
  paintSleeveHems(P, M, bare);
  // emblem
  const cen = o === 'jersey' || o === 'armor' || o === 'cloak' ? [CX + 1.5, 95, 4.2] : o === 'gi' ? [CX - W * 0.48, 93, 3.8] : [CX - W * 0.45, 94, 3.4];
  paintEmblem(P, M, cen[0], cen[1], cen[2]);
}

function paintSleeveHems(P: Painter, M: Model, bare: boolean) {
  if (bare || M.st.sleeves !== 'short') return;
  const W = M.shoulder;
  trimLine(P, M, spline([[CX - W - 1.6, 98], [CX - W + 2.5, 101], [CX - W + 4, 124]], false), 0.9);
}

// ------------------------------------------------------------- collar + front accessories
export function paintCollar(P: Painter, M: Model) {
  const st = M.st;
  const o = M.app.outfit;
  const W = M.shoulder;
  const C = o === 'armor' ? tone(mix(M.metal.base, M.prim.base, 0.4), 1.2) : M.prim;
  if (st.cut && st.collar !== 'fur') return;
  switch (st.collar) {
    case 'high': {
      P.part([spline([[CX - 10.5, 79], [CX - 10, 69.5], [CX - 3, 72], [CX + 7, 71.5], [CX + 13, 68.6], [CX + 13.5, 78.4], [CX + 2, 81.5]])], css(C.base), C.ink, (s) => {
        s.fillStyle = linGrad(s, CX - 10, 0, CX + 14, 0, [[0, C.hi, 0.5], [1, C.deep, 0.6]]); s.fillRect(CX - 14, 66, 30, 18);
      });
      trimLine(P, M, spline([[CX - 9.8, 70], [CX - 3, 72.4], [CX + 7, 72], [CX + 12.8, 69.2]], false), 0.8);
      break;
    }
    case 'fur': {
      const F = tone(mix(M.sec.base, [236, 226, 206], 0.55), 0.8);
      const pts: V[] = [];
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const xx = CX - W + 3 + t * (W * 1.9 - 4), yy = 80 - Math.sin(t * Math.PI) * 7;
        pts.push([xx, yy - 3.4, 0.6]);
      }
      for (let i = n; i >= 0; i--) {
        const t = i / n;
        const xx = CX - W + 4 + t * (W * 1.9 - 6), yy = 87 - Math.sin(t * Math.PI) * 4 + (i % 2 ? 3.2 : 0);
        pts.push([xx, yy, i % 2 ? 0 : 0.8]);
      }
      P.part([spline(pts)], css(F.base), F.ink, (s) => {
        s.fillStyle = linGrad(s, 0, 72, 0, 90, [[0, F.hi, 0.6], [1, F.deep, 0.5]]); s.fillRect(0, 66, 100, 28);
        s.strokeStyle = css(F.lo, 0.7); s.lineWidth = 0.45;
        for (let i = 0; i < 18; i++) { const xx = CX - W + 6 + i * W * 0.1; s.beginPath(); s.moveTo(xx, 80 - Math.sin(i / 18 * Math.PI) * 6); s.lineTo(xx + 1, 84 - Math.sin(i / 18 * Math.PI) * 4); s.stroke(); }
      });
      break;
    }
    case 'mantle': {
      const T = o === 'armor' ? C : M.sec;
      P.part([spline([[CX - 9, NECK_Y - 2.5], [CX - W + 2, 82], [CX - W - 1.5, 92, 0], [CX - W + 8, 95], [CX - 3, 91], [CX + 3, 91.5], [CX + W * 0.9 - 5, 94], [CX + W * 0.9 + 1.5, 91, 0], [CX + W * 0.9 - 2, 81.5], [CX + 10, NECK_Y - 3]])], css(T.base), T.ink, (s) => {
        fabricShade(s, M, T);
      });
      trimLine(P, M, spline([[CX - W - 0.5, 91.6], [CX - W + 8, 94.6], [CX - 3, 90.6], [CX + 3, 91], [CX + W * 0.9 - 5, 93.6], [CX + W * 0.9 + 1, 90.8]], false), 0.9);
      P.part([ellipse(CX, 88.6, 2.6, 2.6)], css(M.gold.base), M.gold.ink, (s) => { s.fillStyle = css(M.glow, 0.8); s.fill(ellipse(CX, 88.6, 1.2, 1.2)); }, { lw: 0.7 });
      break;
    }
    case 'v': {
      if (o === 'gi' || o === 'robe' || o === 'vest' || o === 'dress') break;
      P.part([spline([[CX - 7, NECK_Y - 1.2], [CX + 8, NECK_Y - 1.6], [CX + 1.6, 89, 0]])], css(M.skin.base), M.skin.ink, (s) => { s.fillStyle = css(M.skin.lo, 0.6); s.fillRect(CX - 10, 70, 20, 9); }, { lw: 0.6 });
      trimLine(P, M, spline([[CX - 7, NECK_Y - 1], [CX + 1.6, 89], [CX + 8, NECK_Y - 1.4]], false), 1);
      break;
    }
    case 'round': {
      if (o === 'dress' || o === 'gi') break;
      trimLine(P, M, spline([[CX - 8.6, NECK_Y - 1.2], [CX + 0.5, 81.4], [CX + 9.4, NECK_Y - 1.6]], false), 1.3);
      break;
    }
  }
  const acc = M.app.accessory;
  if (acc === 'cape') {
    const C2 = M.sec;
    const lin = M.acc;
    // standing cape collar either side of the neck, lining showing inside
    for (const sd of [-1, 1] as const) {
      const nx = CX + (sd === -1 ? -9 : 10.5);
      const outer = spline([[nx, NECK_Y + 2], [nx + sd * 3, 66], [nx + sd * 9, 60, 0], [nx + sd * 12, 70], [nx + sd * 14, 80, 0], [nx + sd * 6, 80]]);
      P.part([outer], css(C2.base), C2.ink, (s) => {
        s.fillStyle = css(lin.base); s.fill(spline([[nx + sd * 0.8, NECK_Y + 1], [nx + sd * 3, 67], [nx + sd * 8.4, 61.4, 0], [nx + sd * 7, 70], [nx + sd * 4, NECK_Y + 1]]));
        s.fillStyle = linGrad(s, nx, 60, nx + sd * 14, 80, [[0, C2.hi, 0.3], [1, C2.deep, 0.5]]); s.fillRect(nx - 16, 56, 32, 28);
      });
    }
    P.part([ellipse(CX - 8.4, NECK_Y + 3, 2.4, 2.4), ellipse(CX + 10.4, NECK_Y + 2.4, 2.2, 2.2)], css(M.gold.base), M.gold.ink, (s) => { s.fillStyle = css(M.gold.hi); s.fill(ellipse(CX - 9, NECK_Y + 2.2, 0.8, 0.8)); }, { lw: 0.7 });
    P.line(spline([[CX - 6.4, NECK_Y + 3.4], [CX + 1, NECK_Y + 6.2], [CX + 8.4, NECK_Y + 3]], false), M.gold.base, 0.6);
  }
  if (acc === 'necklace') {
    P.line(spline([[CX - 8, NECK_Y - 0.5], [CX - 3, 84], [CX + 1.5, 86], [CX + 6, 83.6], [CX + 9, NECK_Y - 1]], false), M.gold.base, 0.7);
    P.part([spline([[CX + 1.5, 85], [CX + 4, 88.4], [CX + 1.5, 92, 0], [CX - 1, 88.4]])], css(mix(M.acc.base, M.glow, 0.3)), M.gold.ink, (s) => { s.fillStyle = '#fff'; s.fill(ellipse(CX + 0.8, 87.6, 0.6, 0.9)); }, { lw: 0.7 });
  }
  if (acc === 'belt' && M.app.outfit !== 'gi') {
    const L = tone([110, 72, 48]);
    P.part([spline([[CX - W + 7, 81, 0], [CX - W + 12, 80, 0], [CX + W * 0.9 + 1, 104, 0], [CX + W * 0.9 - 5, 124, 0]])], css(L.base), L.ink, (s) => { s.fillStyle = css(L.hi, 0.5); s.fillRect(0, 70, 100, 2); });
    P.part([spline([[CX + 2, 88, 0], [CX + 7, 90.5, 0], [CX + 5, 95, 0], [CX, 92.5, 0]])], css(M.gold.base), M.gold.ink, undefined, { lw: 0.6 });
  }
  if (acc === 'scarf') {
    const C3 = M.acc;
    P.part([spline([[CX - 12, 72], [CX - 4, 69], [CX + 8, 68.6], [CX + 14, 71], [CX + 14, 79], [CX + 4, 82], [CX - 7, 81.4], [CX - 13, 79]])], css(C3.base), C3.ink, (s) => {
      s.fillStyle = linGrad(s, CX - 12, 70, CX + 14, 82, [[0, C3.hi, 0.5], [1, C3.deep, 0.6]]); s.fillRect(CX - 16, 64, 34, 22);
      s.strokeStyle = css(C3.lo, 0.8); s.lineWidth = 0.6;
      s.beginPath(); s.moveTo(CX - 11, 76); s.quadraticCurveTo(CX + 1, 79, CX + 13, 74.6); s.stroke();
    });
    P.part([spline([[CX - 8, 79], [CX - 3, 80], [CX - 1.6, 100], [CX - 4.6, 124, 0], [CX - 6, 98], [CX - 10, 124, 0], [CX - 10, 92]])], css(C3.base), C3.ink, (s) => {
      s.fillStyle = css(C3.lo, 0.5); s.fillRect(CX - 7, 80, 8, 30);
      s.fillStyle = css(M.trim.base); s.fillRect(CX - 12, 97, 14, 1.4);
    });
  }
}

// ------------------------------------------------------------- foreground weapon hints
export function paintForeground(P: Painter, M: Model) {
  if (paintWearProp(P, M)) return;
  const w = M.app.weapon;
  const S = M.skin;
  const wr = M.st.wrists;
  if (w === 'fists' || w === 'claws') {
    const glove = wr === 'gloves' ? M.sec : null;
    void S;
    const T = glove ?? S;
    const bx = 81, by = 92;
    const wrapC: RGB = wr === 'bands' ? M.trim.base : [240, 236, 226];
    // forearm
    P.part([spline([[bx - 7.5, 126, 0], [bx - 6.6, 97], [bx + 5.6, 96.4], [bx + 7.4, 126, 0]])], css(T.base), T.ink, (s) => {
      s.fillStyle = linGrad(s, bx - 7, 0, bx + 7, 0, [[0, T.hi, 0.4], [1, T.deep, 0.6]]); s.fillRect(bx - 10, 94, 20, 16);
      if (wr === 'wraps' || wr === 'bands') { s.fillStyle = css(wrapC); s.fillRect(bx - 10, 99.4, 20, 2.6); s.fillRect(bx - 10, 103.2, 20, 2.6); s.fillStyle = css([0, 0, 0], 0.15); s.fillRect(bx - 10, 101.6, 20, 0.5); }
      if (wr === 'bracers') { s.fillStyle = linGrad(s, bx - 8, 0, bx + 8, 0, [[0, M.metal.hi], [1, M.metal.deep]]); s.fillRect(bx - 10, 99, 20, 10); }
    });
    // fist
    const fist = spline([[bx - 9, by - 3], [bx - 7, by - 7.6], [bx + 7.4, by - 8], [bx + 9.6, by - 3.6], [bx + 8.8, by + 4.6], [bx + 5, by + 7], [bx - 6.6, by + 7], [bx - 9.4, by + 3]]);
    P.part([fist], css(T.base), T.ink, (s) => {
      s.fillStyle = linGrad(s, bx - 9, by - 8, bx + 9, by + 7, [[0, T.hi, 0.6], [0.5, T.base, 0], [1, T.deep, 0.55]]); s.fillRect(bx - 12, by - 10, 24, 20);
      s.strokeStyle = css(T.ink, 0.75); s.lineWidth = Math.max(0.45, P.px * 0.6); s.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const xx = bx - 4.6 + i * 4.4; s.beginPath(); s.moveTo(xx, by - 7.8); s.quadraticCurveTo(xx + 0.4, by - 4, xx - 0.2, by - 0.6); s.stroke(); }
      s.beginPath(); s.moveTo(bx - 8.6, by - 1.8); s.quadraticCurveTo(bx, by - 0.4, bx + 9.2, by - 1.6); s.stroke();
      s.fillStyle = css(T.hi, 0.55); for (let i = 0; i < 4; i++) s.fill(ellipse(bx - 6.6 + i * 4.4, by - 6.4, 1.4, 0.8));
      if (wr === 'wraps') { s.fillStyle = css(wrapC, 0.95); s.fill(spline([[bx - 10, by - 6], [bx + 10, by - 6.6, 0], [bx + 10, by - 4.2, 0], [bx - 10, by - 3.6, 0]])); }
    });
    // thumb across the front
    P.part([spline([[bx - 9.6, by + 0.6], [bx - 1, by + 0.2], [bx + 2.6, by + 2.6], [bx + 0.6, by + 5.2], [bx - 8.6, by + 5.6]])], css(T.base), T.ink, (s) => {
      s.fillStyle = linGrad(s, 0, by, 0, by + 6, [[0, T.hi, 0.5], [1, T.lo, 0.5]]); s.fillRect(bx - 12, by - 1, 18, 8);
      s.fillStyle = css(mix(T.hi, [255, 220, 220], 0.3), 0.7); s.fill(ellipse(bx + 0.6, by + 2.2, 1.3, 1));
    }, { lw: 0.8 });
    if (w === 'claws') {
      for (let i = 0; i < 3; i++) P.part([spline([[bx - 5 + i * 4.2, 88, 0], [bx - 2.6 + i * 4.2, 88, 0], [bx - 2 + i * 5.2, 72 + i, 0]])], css(M.metal.base), M.metal.ink, (s) => { s.fillStyle = css(M.metal.hi, 0.8); s.fillRect(bx - 6 + i * 4.2, 70, 1.2, 20); }, { lw: 0.6 });
    }
  } else if (w === 'ball') {
    const bx = 84, by = 95, r = 9;
    P.part([ellipse(bx, by, r, r)], '#f6f4ee', [30, 26, 36], (s) => {
      s.fillStyle = '#26222c';
      const pent = (cx: number, cy: number, rr: number) => { const p = new Path2D(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; i ? p.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : p.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } p.closePath(); s.fill(p); };
      pent(bx, by, 3); pent(bx - 7, by - 4, 2.6); pent(bx + 6, by - 6, 2.4); pent(bx + 5, by + 6, 2.6); pent(bx - 5, by + 7, 2.4);
      s.fillStyle = radGrad(s, bx - 3, by - 4, 0, r * 1.4, [[0, [255, 255, 255], 0.3], [0.6, [255, 255, 255], 0], [1, [60, 50, 80], 0.6]]); s.fillRect(bx - r, by - r, r * 2, r * 2);
    });
  } else if (w === 'shuriken') {
    const bx = 85, by = 92;
    const p = new Path2D();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3, rr = i % 2 ? 2.4 : 8; i ? p.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr) : p.moveTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr); }
    p.closePath();
    P.part([p], css(M.metal.base), M.metal.ink, (s) => { s.fillStyle = linGrad(s, bx - 8, by - 8, bx + 8, by + 8, [[0, M.metal.hi], [1, M.metal.deep]]); s.fill(p); s.fillStyle = css(M.metal.deep); s.fill(ellipse(bx, by, 1.4, 1.4)); });
  } else if (w === 'book') {
    const bx = 84, by = 93;
    glowDot(P.x, bx, by - 2, 12, M.glow, 0.5);
    P.part([spline([[bx - 10, by - 2, 0], [bx, by + 1, 0], [bx + 10, by - 3, 0], [bx + 9, by + 8, 0], [bx, by + 11, 0], [bx - 9, by + 7, 0]])], css(M.sec.base), M.sec.ink);
    P.part([spline([[bx - 9, by - 3.6, 0], [bx, by - 0.6, 0], [bx + 9, by - 4.6, 0], [bx + 8, by + 5.6, 0], [bx, by + 9, 0], [bx - 8, by + 5, 0]])], '#f4ecd8', [80, 60, 50], (s) => {
      s.strokeStyle = 'rgba(120,100,90,0.6)'; s.lineWidth = 0.4;
      for (let i = 0; i < 3; i++) { s.beginPath(); s.moveTo(bx - 7, by + i * 2.4); s.lineTo(bx - 1.5, by + 2 + i * 2.4); s.stroke(); s.beginPath(); s.moveTo(bx + 1.5, by + 1.6 + i * 2.4); s.lineTo(bx + 7, by - 1 + i * 2.4); s.stroke(); }
    });
    twinkle(P.x, bx + 3, by - 8, 2.6, mix(M.glow, [255, 255, 255], 0.5), 0.9);
  }
}
