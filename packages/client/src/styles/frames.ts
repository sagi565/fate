// ============================================================================
// 9-slice UI frames, generated at runtime as SVG data URLs and exposed as CSS
// custom properties (--fr-<name>) for `border-image`. The SVG's user unit is one
// UI pixel (1rem), so the CSS slice numbers stay small integers while the
// browser rasterises the rounded, gradient-lit trim smoothly at any UI scale.
// ============================================================================
import type { Rank } from '@fate/shared';
import { RANK_COLORS } from '@fate/shared';

interface Ring { c: string; hl?: string; sh?: string }
interface FrameSpec { rings: Ring[]; fill: string; fillHl?: string; chamfer?: number; gem?: string; studs?: string; inner?: number }

let gid = 0;
/** Draws concentric rounded rings around a fill. Returns { url, slice }. */
function frame(spec: FrameSpec): { url: string; slice: number } {
  const R = spec.rings.length;
  const slice = R + (spec.inner ?? 1);
  const S = slice * 2 + 2;
  // corner radius grows with the old chamfer, clamped inside the slice
  const rad = Math.min(slice - 0.25, 1.2 + (spec.chamfer ?? 1) * 1.15);
  const defs: string[] = [];
  const body: string[] = [];
  const rr = (i: number, fill: string) => {
    const r = Math.max(0.3, rad - i * 0.85);
    body.push(`<rect x="${i}" y="${i}" width="${S - i * 2}" height="${S - i * 2}" rx="${r.toFixed(2)}" fill="${fill}"/>`);
  };
  spec.rings.forEach((ring, i) => {
    if (ring.hl || ring.sh) {
      const id = `g${gid++}`;
      defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
        + `<stop offset="0" stop-color="${ring.hl ?? ring.c}"/><stop offset=".45" stop-color="${ring.c}"/>`
        + `<stop offset=".55" stop-color="${ring.c}"/><stop offset="1" stop-color="${ring.sh ?? ring.c}"/></linearGradient>`);
      rr(i, `url(#${id})`);
    } else rr(i, ring.c);
  });
  // the fill punches through the rings' inner area (clear first so translucent fills stay translucent)
  const inner = Math.max(0.3, rad - R * 0.85);
  const holeId = `m${gid++}`;
  defs.push(`<mask id="${holeId}"><rect width="${S}" height="${S}" fill="#fff"/>`
    + `<rect x="${R}" y="${R}" width="${S - R * 2}" height="${S - R * 2}" rx="${inner.toFixed(2)}" fill="#000"/></mask>`);
  const rings = body.join('');
  const fillParts = [`<rect x="${R}" y="${R}" width="${S - R * 2}" height="${S - R * 2}" rx="${inner.toFixed(2)}" fill="${spec.fill}"/>`];
  if (spec.fillHl) {
    const id = `h${gid++}`;
    defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${spec.fillHl}" stop-opacity=".9"/>`
      + `<stop offset="1" stop-color="${spec.fillHl}" stop-opacity="0"/></linearGradient>`);
    fillParts.push(`<rect x="${R}" y="${R}" width="${S - R * 2}" height="1.1" rx="${Math.min(inner, 0.55).toFixed(2)}" fill="url(#${id})"/>`);
  }
  const gems: string[] = [];
  if (spec.gem) {
    const o = Math.max(1, R - 2) + 1.5;
    for (const [cx, cy] of [[o, o], [S - o, o], [o, S - o], [S - o, S - o]]) {
      gems.push(`<circle cx="${cx}" cy="${cy}" r="1.2" fill="${spec.gem}" opacity=".35"/>`
        + `<path d="M${cx} ${cy - 0.85}L${cx + 0.85} ${cy}L${cx} ${cy + 0.85}L${cx - 0.85} ${cy}Z" fill="${spec.gem}"/>`);
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">`
    + `<defs>${defs.join('')}</defs><g mask="url(#${holeId})">${rings}</g>${fillParts.join('')}${gems.join('')}</svg>`;
  return { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, slice };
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
