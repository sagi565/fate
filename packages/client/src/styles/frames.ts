// ============================================================================
// 9-slice UI frames, generated at runtime as SVG data URLs and exposed as CSS
// custom properties (--fr-<name>) for `border-image`. The SVG's user unit is one
// UI unit (1rem), so the CSS slice numbers stay small integers while the browser
// rasterises the rounded, gradient-lit trim as vectors at any UI scale / DPR.
//
// Frames draw only the *trim* (outer rim, metal ring, inner inlay, corner
// ornaments). The panel body is painted by CSS (gradients + border-radius +
// soft box-shadows), so fills can span the whole panel instead of being
// stretched from a 2-unit centre slice. Every frame class in fate-ui.css sets
// a border-radius equal to the frame's outer radius (FRAME_RADIUS) so the CSS
// body and shadow follow the same curve as the trim.
// ============================================================================
import type { Rank } from '@fate/shared';
import { RANK_COLORS } from '@fate/shared';

/** A ring is a band of width `w` (default 1) drawn inside the previous one. */
interface Ring { c: string; hl?: string; sh?: string; w?: number; a?: number }
interface FrameSpec {
  slice: number; radius: number; rings: Ring[];
  /** Optional fill painted inside the rings (most frames leave the body to CSS). */
  fill?: string;
  /** Hairline inlay `at` units in from the outer edge. */
  inlay?: { at: number; c: string; w?: number };
  /** Small ornament at each inlay corner. */
  gem?: string;
}

let gid = 0;
const f = (n: number) => +n.toFixed(3);

function frame(spec: FrameSpec): string {
  const { slice, radius } = spec;
  const S = slice * 2 + 2;
  const defs: string[] = [];
  const body: string[] = [];
  const rr = (o: number, fill: string, extra = '') => {
    const r = Math.max(0.2, radius - o);
    return `<rect x="${f(o)}" y="${f(o)}" width="${f(S - o * 2)}" height="${f(S - o * 2)}" rx="${f(r)}" fill="${fill}"${extra}/>`;
  };
  // rings: each one is a filled rounded rect with the next one's area cut out (even-odd path)
  let o = 0;
  for (const ring of spec.rings) {
    const w = ring.w ?? 1;
    let fill = ring.c;
    if (ring.hl || ring.sh) {
      const id = `g${gid++}`;
      defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
        + `<stop offset="0" stop-color="${ring.hl ?? ring.c}"/><stop offset=".42" stop-color="${ring.c}"/>`
        + `<stop offset=".6" stop-color="${ring.c}"/><stop offset="1" stop-color="${ring.sh ?? ring.c}"/></linearGradient>`);
      fill = `url(#${id})`;
    }
    body.push(ringPath(S, o, w, radius, fill, ring.a));
    o += w;
  }
  if (spec.fill) body.push(rr(o, spec.fill));
  if (spec.inlay) {
    const { at, c, w = 0.35 } = spec.inlay;
    const r = Math.max(0.3, radius - at);
    body.push(`<rect x="${f(at + w / 2)}" y="${f(at + w / 2)}" width="${f(S - at * 2 - w)}" height="${f(S - at * 2 - w)}" rx="${f(r)}" fill="none" stroke="${c}" stroke-width="${w}"/>`);
    if (spec.gem) {
      const p = at + 0.15 + Math.max(0, r * 0.3);
      for (const [cx, cy] of [[p, p], [S - p, p], [p, S - p], [S - p, S - p]]) {
        const d = 0.95;
        body.push(`<path d="M${f(cx)} ${f(cy - d)}L${f(cx + d)} ${f(cy)}L${f(cx)} ${f(cy + d)}L${f(cx - d)} ${f(cy)}Z" fill="${spec.gem}"/>`
          + `<circle cx="${f(cx)}" cy="${f(cy)}" r=".32" fill="#fff8e0" opacity=".9"/>`);
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">`
    + `<defs>${defs.join('')}</defs>${body.join('')}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Rounded-rect band from inset `o` to `o + w`, as one even-odd path. */
function ringPath(S: number, o: number, w: number, radius: number, fill: string, alpha?: number): string {
  const rect = (i: number) => {
    const r = Math.max(0.2, radius - i); const x0 = i, y0 = i, x1 = S - i, y1 = S - i;
    return `M${f(x0 + r)} ${f(y0)}H${f(x1 - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x1)} ${f(y0 + r)}V${f(y1 - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x1 - r)} ${f(y1)}`
      + `H${f(x0 + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x0)} ${f(y1 - r)}V${f(y0 + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x0 + r)} ${f(y0)}Z`;
  };
  return `<path fill-rule="evenodd" d="${rect(o)}${rect(o + w)}" fill="${fill}"${alpha !== undefined ? ` opacity="${alpha}"` : ''}/>`;
}

/** Outer radius (in rem) of each frame; fate-ui.css mirrors these as border-radius. */
export const FRAME_RADIUS = { panel: 6, steel: 4, card: 4, tooltip: 3, rank: 6 } as const;

const RIM = 'rgba(4,3,8,.85)';
const GOLD: Ring = { c: '#b8925a', hl: '#fbe7b2', sh: '#6e4f2a', w: 1 };
const STEEL: Ring = { c: '#4d4866', hl: '#8d87ad', sh: '#2a2539', w: 0.75 };

export type FrameName = 'panel' | 'panel-steel' | 'card' | 'tooltip' | 'banner';

function specs(): Record<FrameName, FrameSpec> {
  return {
    panel: { slice: 6, radius: FRAME_RADIUS.panel, rings: [{ c: RIM, w: 0.5 }, GOLD, { c: '#1a1308', w: 0.4, a: 0.9 }], inlay: { at: 3, c: 'rgba(241,215,154,.24)', w: 0.3 }, gem: '#e9c77e' },
    'panel-steel': { slice: 4, radius: FRAME_RADIUS.steel, rings: [{ c: RIM, w: 0.5 }, STEEL, { c: 'rgba(0,0,0,.35)', w: 0.35 }] },
    card: { slice: 4, radius: FRAME_RADIUS.card, rings: [{ c: RIM, w: 0.5 }, { c: '#3a3452', hl: '#6c6490', sh: '#231f33', w: 0.6 }] },
    tooltip: { slice: 3, radius: FRAME_RADIUS.tooltip, rings: [{ c: RIM, w: 0.5 }, { c: '#6f6290', hl: '#b6a6dc', sh: '#3a2f52', w: 0.6 }] },
    banner: { slice: 6, radius: FRAME_RADIUS.panel, rings: [{ c: RIM, w: 0.5 }, GOLD], inlay: { at: 3, c: 'rgba(241,215,154,.25)', w: 0.3 }, gem: '#e9c77e' },
  };
}

function rankSpec(r: Rank): FrameSpec {
  const col = RANK_COLORS[r];
  const v = parseInt(col.slice(1), 16);
  const m = (k: number) => '#' + [16, 8, 0].map((s) => Math.max(0, Math.min(255, Math.round(((v >> s) & 255) * k)))).map((n) => n.toString(16).padStart(2, '0')).join('');
  const lift = (k: number) => '#' + [16, 8, 0].map((s) => { const c = (v >> s) & 255; return Math.round(c + (255 - c) * k); }).map((n) => n.toString(16).padStart(2, '0')).join('');
  return {
    slice: 6, radius: FRAME_RADIUS.rank,
    rings: [{ c: RIM, w: 0.5 }, { c: m(0.8), hl: lift(0.55), sh: m(0.42), w: 1.1 }, { c: m(0.25), w: 0.4, a: 0.9 }],
    inlay: { at: 3, c: `${lift(0.3)}44`, w: 0.3 }, gem: lift(0.6),
  };
}

let installed = false;
/** Generates all frames once and publishes them as CSS variables on :root. */
export function installFrames(): void {
  if (installed) return; installed = true;
  const root = document.documentElement.style;
  for (const [name, spec] of Object.entries(specs())) root.setProperty(`--fr-${name}`, `url("${frame(spec)}")`);
  for (const r of ['E', 'D', 'C', 'B', 'A', 'S'] as Rank[]) root.setProperty(`--fr-rank-${r}`, `url("${frame(rankSpec(r))}")`);
}
