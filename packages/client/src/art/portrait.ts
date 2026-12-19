// ---------------------------------------------------------------------------
// Bust portrait painter. A dedicated head-and-shoulders painting in a 3/4 view,
// drawn with vector paths directly at the output size (not a crop of the
// sprite): coloured line art, soft cel shading, expressive anime eyes, the
// name's hair / headwear / outfit / accessory, an element backdrop and a
// rank-aware rim light. The canvas is authored in a 100×100 unit space.
// ---------------------------------------------------------------------------
import { makeCanvas, ctx2d } from './core/raster';
import { LookInput, lookSeed } from './character/sheet';
import { hashStr } from './core/rng';
import { mix, rgba, clamp } from './core/color';
import { buildModel } from './portrait/model';
import { Painter } from './portrait/paint';
import { hairShape } from './portrait/hair';
import { paintNeck, paintEar, paintFace, paintHair, paintHairExtras, paintBrowsAndLate, paintHairFx } from './portrait/face';
import { planHeadwear, paintMask } from './portrait/headwear';
import { paintBodyBack, paintTorso, paintCollar, paintForeground } from './portrait/body';
import { paintBackdrop, paintVignette, paintAura } from './portrait/backdrop';
import { spline } from './portrait/paint';

const HEAD_X = 49, HEAD_Y = 40;

export function renderPortrait(look: LookInput, size = 64): HTMLCanvasElement {
  size = Math.max(16, Math.round(size));
  const seed = hashStr(lookSeed(look));
  const M = buildModel(look, seed);
  const out = makeCanvas(size, size);
  const ox = ctx2d(out);
  const k = size / 100;
  ox.setTransform(k, 0, 0, k, 0, 0);
  paintBackdrop(ox, M);
  paintAura(ox, M);

  const char = makeCanvas(size, size);
  const P = new Painter(char, size);
  const x = P.x;
  const H = hairShape(M.hair, M.R);
  const plan = planHeadwear(P, M);
  const hk = M.headK;
  const top = Math.min(H.top, plan.top);
  // tall silhouettes: first slide the bust down a little, then shrink it
  const over = 4 - (HEAD_Y + top * hk);
  const shift = clamp(over, 0, 7);
  const g = clamp(95 / (100 - (HEAD_Y + shift + top * hk)), 0.76, 1);
  // small HUD sizes: frame the face a little tighter
  if (size <= 72) { const z = 1.12; x.translate(50, 44); x.scale(z, z); x.translate(-50, -44); }
  x.translate(0, shift);
  x.translate(50, 100); x.scale(g, g); x.translate(-50, -100);
  const inHead = (fn: () => void) => { x.save(); x.translate(HEAD_X, HEAD_Y); x.scale(hk, hk); fn(); x.restore(); };
  const clipped = (fn: () => void) => { x.save(); if (plan.hairClip) x.clip(plan.hairClip); fn(); x.restore(); };

  // behind the body
  paintBodyBack(P, M);
  inHead(() => { plan.back?.(); clipped(() => paintHair(P, M, H, 'back')); });
  paintTorso(P, M);
  inHead(() => paintNeck(P, M));
  paintCollar(P, M);
  inHead(() => {
    paintEar(P, M);
    const casters = [...(H.fringe ? H.front.map((s) => spline(s)) : []), ...plan.casters];
    paintFace(P, M, casters);
    plan.mid?.();
    clipped(() => { paintHair(P, M, H, 'front'); paintHairExtras(P, M, H); });
    paintBrowsAndLate(P, M);
    paintMask(P, M);
    plan.front?.();
    paintHairFx(P, M, H);
  });
  paintForeground(P, M);

  // rim light: a thin crescent on the back-lit (right/top) edge
  const rimC = mix(mix(M.elem, M.glow, 0.5), [255, 255, 255], 0.35);
  const rim = makeCanvas(size, size);
  const rx = ctx2d(rim);
  const d = Math.max(1, size * 0.011);
  rx.drawImage(char, 0, 0);
  rx.globalCompositeOperation = 'source-in'; rx.fillStyle = rgba(rimC, 1); rx.fillRect(0, 0, size, size);
  rx.globalCompositeOperation = 'destination-out'; rx.drawImage(char, -d, d * 0.7);
  const cx = ctx2d(char);
  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.globalCompositeOperation = 'source-atop'; cx.globalAlpha = 0.45 + M.rankTier * 0.07;
  cx.drawImage(rim, 0, 0);
  cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;

  ox.save();
  ox.setTransform(1, 0, 0, 1, 0, 0);
  ox.shadowColor = rgba(mix(M.glow, M.elem, 0.4), 0.5 + M.rankTier * 0.08);
  ox.shadowBlur = size * (0.03 + M.rankTier * 0.008);
  ox.drawImage(char, 0, 0);
  ox.restore();
  paintVignette(ox, M);
  return out;
}
