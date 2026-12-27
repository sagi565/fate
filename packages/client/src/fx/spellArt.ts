// Drawings the AI made, turned into pictures: vector layers in a box from -50 to 50,
// finished with a contour, light from above and (for things that shine) a halo, so that
// a few simple shapes sit well next to the rest of the game. Used by the world and by the skill icons.
import { TEXT_SHAPE, type SpellArt, type SpellLayer } from '@fate/shared';

const PAD = 14, BOX = 100 + PAD * 2;
export const ART_BOX = BOX;

interface Shape { path: Path2D; open: boolean; round: { x: number; y: number; r: number } | null; top: number; bottom: number; text?: string }
const shapes = new WeakMap<SpellLayer, Shape>();

function shapeOf(l: SpellLayer): Shape {
  let s = shapes.get(l);
  if (s) return s;
  const word = /^(circle|ellipse|poly|line|rect)\s+/i.exec(l.shape), path = new Path2D(), v = l.shape.slice(word?.[0].length ?? 0).split(/[\s,]+/).map(Number).filter(Number.isFinite).map((x) => Math.max(-200, Math.min(200, x)));
  s = { path, open: false, round: null, top: -50, bottom: 50 };
  const sign = TEXT_SHAPE.exec(l.shape);
  if (sign) {
    const size = Math.min(130, Number(sign[3])), y = Number(sign[2]);
    s = { ...s, text: sign[4]!, round: { x: Number(sign[1]), y, r: size }, top: y - size / 2, bottom: y + size / 2 };
    shapes.set(l, s);
    return s;
  }
  const [a = 0, b = 0, c = 10, d = c, e = 0] = v;
  switch (word?.[1]!.toLowerCase()) {
    case 'circle': path.arc(a, b, Math.abs(c), 0, Math.PI * 2); s.round = { x: a, y: b, r: Math.abs(c) }; break;
    case 'ellipse': path.ellipse(a, b, Math.abs(c), Math.abs(d), (e * Math.PI) / 180, 0, Math.PI * 2); s.round = { x: a, y: b, r: Math.max(Math.abs(c), Math.abs(d)) }; break;
    case 'rect': path.rect(a, b, c, d); s.top = Math.min(b, b + d); s.bottom = Math.max(b, b + d); break;
    case 'poly': case 'line': {
      const ys: number[] = [];
      for (let i = 0; i + 1 < v.length; i += 2) { if (i) path.lineTo(v[i]!, v[i + 1]!); else path.moveTo(v[i]!, v[i + 1]!); ys.push(v[i + 1]!); }
      if (word![1]!.toLowerCase() === 'poly') path.closePath(); else s.open = true;
      s.top = Math.min(...ys); s.bottom = Math.max(...ys);
      break;
    }
    default: path.addPath(new Path2D(l.shape));
  }
  if (!Number.isFinite(s.top) || !Number.isFinite(s.bottom)) { s.top = -50; s.bottom = 50; }
  if (s.bottom - s.top < 1) s.bottom = s.top + 1;
  shapes.set(l, s);
  return s;
}

/** A layer that cannot be drawn is left out; the rest of the picture stands. */
function paint(g: CanvasRenderingContext2D, art: SpellArt): void {
  g.lineCap = g.lineJoin = 'round';
  for (const l of art.layers) try { paintLayer(g, l); } catch (err) { console.warn('[spell] layer left out', l.shape.slice(0, 60), err); }
}

function paintLayer(g: CanvasRenderingContext2D, l: SpellLayer): void {
  const s = shapeOf(l);
  if (s.text && s.round) {
    g.font = `900 ${s.round.r}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (l.stroke) { g.strokeStyle = l.stroke; g.lineWidth = l.lw ?? 5; g.strokeText(s.text, s.round.x, s.round.y); }
    const fill = g.createLinearGradient(0, s.top, 0, s.bottom);
    fill.addColorStop(0, l.fill ?? l.stroke!); fill.addColorStop(1, l.fill2 ?? l.fill ?? l.stroke!);
    g.fillStyle = fill; g.fillText(s.text, s.round.x, s.round.y);
    return;
  }
  if (l.fill && !s.open) {
    let fill: string | CanvasGradient = l.fill;
    if (l.fill2) {
      const r = s.round, q = r ? g.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.r) : g.createLinearGradient(0, s.top, 0, s.bottom);
      q.addColorStop(0, l.fill); q.addColorStop(1, l.fill2); fill = q;
    }
    g.fillStyle = fill; g.fill(s.path);
  }
  if (l.stroke || s.open) { g.strokeStyle = l.stroke ?? l.fill!; g.lineWidth = l.lw ?? 5; g.stroke(s.path); }
}

function sheet(px: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = c.height = px;
  return [c, c.getContext('2d')!];
}

/** The finished drawing, px × px for the whole box with its margin. `shine` 0..1: lit from within, no dark contour. */
export function paintArt(art: SpellArt, px: number, shine = 0, contour = 2.4): HTMLCanvasElement {
  const k = px / BOX, [body, g] = sheet(px);
  g.setTransform(k, 0, 0, k, px / 2, px / 2);
  paint(g, art);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const light = g.createLinearGradient(0, px * 0.1, 0, px * 0.9), a = 1 - shine * 0.8;
  light.addColorStop(0, `rgba(255,255,255,${0.3 * a})`); light.addColorStop(0.45, 'rgba(255,255,255,0)'); light.addColorStop(1, `rgba(16,8,36,${0.3 * a})`);
  g.fillStyle = light; g.fillRect(0, 0, px, px);
  const [out, o] = sheet(px);
  if (shine < 0.6) {
    const [dark, d] = sheet(px);
    d.drawImage(body, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = '#1a1226'; d.fillRect(0, 0, px, px);
    const w = contour * k;
    o.globalAlpha = 1 - shine;
    for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; o.drawImage(dark, Math.cos(t) * w, Math.sin(t) * w); }
    o.globalAlpha = 1;
  }
  o.drawImage(body, 0, 0);
  return out;
}

/** The light around a shining thing, to be laid over it additively. */
export function paintHalo(art: SpellArt, px: number): HTMLCanvasElement {
  const k = px / BOX, [body, g] = sheet(px), [out, o] = sheet(px);
  g.setTransform(k, 0, 0, k, px / 2, px / 2);
  paint(g, art);
  for (const [r, a] of [[9, 0.6], [4, 0.35]] as const) { o.filter = `blur(${r * k}px)`; o.globalAlpha = a; o.drawImage(body, 0, 0); }
  return out;
}
