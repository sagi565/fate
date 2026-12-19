// ============================================================================
// Pixel-perfect display. The world is authored at 640×360 (VIEW_W×VIEW_H).
// The canvas backbuffer is that size times an integer factor S (chosen from
// the window size in *device* pixels), and every camera zooms by S. Sprites
// therefore stay perfectly crisp, while motion and text get S× finer steps
// than the chunky 640×360 grid ("pixel, but not too much").
// The canvas is letterboxed in the window; the layout is published as CSS
// variables (--game-scale/left/top/w/h) so the DOM UI can align to it.
// ============================================================================
import { VIEW_H, VIEW_W } from '@fate/shared';

export interface DisplayInfo {
  /** Integer zoom applied to world cameras (backbuffer px per world px). */
  zoom: number;
  /** CSS px of the letterboxed game rect. */
  left: number; top: number; width: number; height: number;
  /** CSS px per world px (may be fractional on HiDPI). */
  cssScale: number;
}

let current: DisplayInfo = { zoom: 1, left: 0, top: 0, width: VIEW_W, height: VIEW_H, cssScale: 1 };
const listeners = new Set<(d: DisplayInfo) => void>();

export function display(): DisplayInfo { return current; }
export function onDisplayChange(fn: (d: DisplayInfo) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function computeDisplay(): DisplayInfo {
  const dpr = Math.max(1, Math.min(4, window.devicePixelRatio || 1));
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // Largest integer multiple that fits in device pixels; never below 1.
  const zoom = Math.max(1, Math.floor(Math.min((vw * dpr) / VIEW_W, (vh * dpr) / VIEW_H)));
  let width = (VIEW_W * zoom) / dpr;
  let height = (VIEW_H * zoom) / dpr;
  // Tiny windows: shrink to fit (fractional, still nearest-neighbour).
  if (width > vw || height > vh) {
    const f = Math.min(vw / width, vh / height);
    width *= f; height *= f;
  }
  // Snap the offset to whole device pixels so the integer grid lines up with the screen.
  const left = Math.round(((vw - width) / 2) * dpr) / dpr;
  const top = Math.round(((vh - height) / 2) * dpr) / dpr;
  return { zoom, left, top, width, height, cssScale: width / VIEW_W };
}

export function applyDisplay(d: DisplayInfo): void {
  current = d;
  const root = document.documentElement.style;
  root.setProperty('--game-scale', String(d.cssScale));
  root.setProperty('--game-zoom', String(d.zoom));
  root.setProperty('--game-left', `${d.left}px`);
  root.setProperty('--game-top', `${d.top}px`);
  root.setProperty('--game-w', `${d.width}px`);
  root.setProperty('--game-h', `${d.height}px`);
  for (const fn of listeners) fn(d);
}

/** Rounds a world coordinate to the backbuffer pixel grid (1/zoom world px). */
export function snap(v: number): number {
  const z = current.zoom;
  return Math.round(v * z) / z;
}
