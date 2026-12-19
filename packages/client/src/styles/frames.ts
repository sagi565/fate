// ============================================================================
// Pixel 9-slice frames, generated at runtime into PNG data URLs and exposed as
// CSS custom properties (--fr-<name>) for `border-image`. One source pixel maps to
// one UI pixel (1rem), so every frame stays razor-crisp at any integer UI scale.
// ============================================================================
import type { Rank } from '@fate/shared';
import { RANK_COLORS } from '@fate/shared';

interface Ring { c: string; hl?: string; sh?: string }
interface FrameSpec { rings: Ring[]; fill: string; fillHl?: string; chamfer?: number; gem?: string; studs?: string; inner?: number }

function hex(c: string): [number, number, number, number] {
  if (c === 'transparent') return [0, 0, 0, 0];
  const m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) { const p = m[1].split(',').map((s) => parseFloat(s)); return [p[0], p[1], p[2], Math.round((p[3] ?? 1) * 255)]; }
  const v = parseInt(c.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 255];
}

/** Draws concentric rings around a fill. Returns { url, slice }. */
function frame(spec: FrameSpec): { url: string; slice: number } {
  const R = spec.rings.length;
  const slice = R + (spec.inner ?? 1);
  const S = slice * 2 + 2;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  const put = (x: number, y: number, col: string) => {
    const [r, gg, b, a] = hex(col); const i = (y * S + x) * 4;
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = a;
  };
  const ch = spec.chamfer ?? 1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = Math.min(x, S - 1 - x), dy = Math.min(y, S - 1 - y);
    const d = Math.min(dx, dy);
    // chamfered corners: pixels whose (dx+dy) is below the chamfer are cut / pushed inward
    const cornerD = dx + dy - ch;
    if (cornerD < 0) continue;
    const ringIdx = Math.min(d, cornerD);
    if (ringIdx < R) {
      const ring = spec.rings[ringIdx];
      const topLeft = (y < S / 2 && dy === ringIdx) || (x < S / 2 && dx === ringIdx);
      const botRight = (y >= S / 2 && dy === ringIdx) || (x >= S / 2 && dx === ringIdx);
      put(x, y, topLeft && ring.hl ? ring.hl : botRight && ring.sh ? ring.sh : ring.c);
    } else {
      put(x, y, spec.fillHl && (dy === R && y < S / 2) ? spec.fillHl : spec.fill);
    }
  }
  if (spec.gem) {
    // tiny diamond gems sitting on each corner of the trim
    const o = Math.max(1, R - 2);
    for (const [cx, cy] of [[o + 1, o + 1], [S - 2 - o, o + 1], [o + 1, S - 2 - o], [S - 2 - o, S - 2 - o]]) {
      put(cx, cy, spec.gem);
    }
  }
  g.putImageData(img, 0, 0);
  return { url: c.toDataURL(), slice };
}

const INK = '#07060c';
const GOLD = { c: '#a88552', hl: '#f1d79a', sh: '#5d4426' };
const STEEL = { c: '#5c5677', hl: '#9b95b8', sh: '#2f2a42' };

export type FrameName =
  | 'panel' | 'panel-steel' | 'inset' | 'slot' | 'slot-hover' | 'btn' | 'btn-hover' | 'btn-press' | 'btn-gold' | 'btn-gold-hover'
  | 'btn-danger' | 'tooltip' | 'bar' | 'chip' | 'input' | 'input-focus' | 'banner' | 'card' | 'plate';

function specs(): Record<FrameName, FrameSpec> {
  return {
    panel: { rings: [{ c: INK }, GOLD, { c: '#3b2c1a' }, { c: INK }], fill: '#120f1c', fillHl: '#3a3352', chamfer: 2, gem: '#ffe7a6', inner: 2 },
    'panel-steel': { rings: [{ c: INK }, STEEL, { c: INK }], fill: 'rgba(14,12,22,0.82)', fillHl: 'rgba(70,64,96,0.7)', chamfer: 2 },
    inset: { rings: [{ c: 'rgba(0,0,0,0.55)', hl: 'rgba(0,0,0,0.7)', sh: 'rgba(120,110,150,0.35)' }], fill: 'rgba(6,5,10,0.55)', chamfer: 1 },
    slot: { rings: [{ c: INK }, { c: '#2b2640', hl: '#15121f', sh: '#4a4366' }], fill: 'rgba(10,9,16,0.88)', chamfer: 1 },
    'slot-hover': { rings: [{ c: INK }, { c: '#8b7445', hl: '#f1d79a', sh: '#8b7445' }], fill: 'rgba(36,30,48,0.95)', chamfer: 1 },
    btn: { rings: [{ c: INK }, { c: '#4a4362', hl: '#8a83a8', sh: '#2a2539' }], fill: '#3a3450', fillHl: '#4a4362', chamfer: 1 },
    'btn-hover': { rings: [{ c: INK }, { c: '#5f5880', hl: '#b4add2', sh: '#383150' }], fill: '#4b4468', fillHl: '#5f5880', chamfer: 1 },
    'btn-press': { rings: [{ c: INK }, { c: '#2a2539', hl: '#1c1828', sh: '#4a4362' }], fill: '#2e2942', chamfer: 1 },
    'btn-gold': { rings: [{ c: INK }, { c: '#c99a45', hl: '#ffe9a8', sh: '#7a5524' }], fill: '#b0802f', fillHl: '#d8ad5a', chamfer: 1 },
    'btn-gold-hover': { rings: [{ c: INK }, { c: '#e0b25a', hl: '#fff6cf', sh: '#8f6630' }], fill: '#c8953c', fillHl: '#ecc472', chamfer: 1 },
    'btn-danger': { rings: [{ c: INK }, { c: '#8a3340', hl: '#e0707a', sh: '#4a1620' }], fill: '#6e2632', fillHl: '#8a3340', chamfer: 1 },
    tooltip: { rings: [{ c: INK }, { c: '#6b5a8f', hl: '#a492cc', sh: '#3a2f52' }], fill: 'rgba(12,10,20,0.97)', chamfer: 1 },
    bar: { rings: [{ c: INK }, { c: '#1a1626' }], fill: 'rgba(6,5,10,0.9)', chamfer: 1 },
    chip: { rings: [{ c: INK }], fill: 'rgba(30,26,44,0.92)', chamfer: 1 },
    input: { rings: [{ c: INK }, { c: '#2a2539', hl: '#0d0b14', sh: '#5a5378' }], fill: 'rgba(8,7,13,0.92)', chamfer: 1 },
    'input-focus': { rings: [{ c: INK }, { c: '#a88552', hl: '#5d4426', sh: '#f1d79a' }], fill: 'rgba(14,12,22,0.96)', chamfer: 1 },
    banner: { rings: [{ c: INK }, GOLD, { c: INK }], fill: 'rgba(10,8,16,0.92)', chamfer: 3, gem: '#ffe7a6' },
    card: { rings: [{ c: INK }, { c: '#3e3757', hl: '#6c6490', sh: '#231f33' }, { c: INK }], fill: '#161322', fillHl: '#322c46', chamfer: 2 },
    plate: { rings: [{ c: INK }, { c: '#2c2740', hl: '#4a4362', sh: '#1a1626' }], fill: 'rgba(16,14,24,0.9)', chamfer: 1 },
  };
}

function rankSpec(r: Rank): FrameSpec {
  const col = RANK_COLORS[r];
  const v = parseInt(col.slice(1), 16);
  const m = (k: number) => '#' + [16, 8, 0].map((s) => Math.max(0, Math.min(255, Math.round(((v >> s) & 255) * k)))).map((n) => n.toString(16).padStart(2, '0')).join('');
  const lift = (k: number) => '#' + [16, 8, 0].map((s) => { const c = (v >> s) & 255; return Math.round(c + (255 - c) * k); }).map((n) => n.toString(16).padStart(2, '0')).join('');
  return { rings: [{ c: INK }, { c: m(0.75), hl: lift(0.45), sh: m(0.4) }, { c: m(0.3) }, { c: INK }], fill: '#100d18', fillHl: '#3a3352', chamfer: 2, gem: lift(0.7), inner: 2 };
}

let installed = false;
/** Generates all frames once and publishes them as CSS variables on :root. */
export function installFrames(): void {
  if (installed) return; installed = true;
  const root = document.documentElement.style;
  const all = specs();
  for (const [name, spec] of Object.entries(all)) {
    const f = frame(spec);
    root.setProperty(`--fr-${name}`, `url("${f.url}")`);
    root.setProperty(`--fs-${name}`, String(f.slice));
  }
  for (const r of ['E', 'D', 'C', 'B', 'A', 'S'] as Rank[]) {
    const f = frame(rankSpec(r));
    root.setProperty(`--fr-rank-${r}`, `url("${f.url}")`);
  }
}
