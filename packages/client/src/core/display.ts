// ============================================================================
// High-resolution display. The world is authored at 640×360 (VIEW_W×VIEW_H)
// world units. The canvas backbuffer covers the letterboxed 16:9 game rect at
// full device resolution, and every world camera zooms by
//   zoom = backbuffer px per world unit   (fractional: 1280×720 → 2, 1080p → 3,
//                                           1366×768 → 2.13, 4K → 6)
// Textures are painted at matching resolution (src/art/core/res.ts) and drawn
// with smooth filtering + antialiasing, so nothing looks pixelated at any size.
// The layout is published as CSS variables (--game-scale/left/top/w/h) so the
// DOM UI can align to it.
// ============================================================================
import { VIEW_H, VIEW_W } from '@fate/shared';

export interface DisplayInfo {
  /** Camera zoom: backbuffer px per world unit (may be fractional). */
  zoom: number;
  /** Backbuffer size in device px. */
  bufferW: number; bufferH: number;
  /** CSS px of the letterboxed game rect. */
  left: number; top: number; width: number; height: number;
  /** CSS px per world unit. */
  cssScale: number;
}

/** Backbuffers above this many device px wide are capped (perf); CSS still scales up. */
const MAX_BUFFER_W = 3840;

let current: DisplayInfo = { zoom: 1, bufferW: VIEW_W, bufferH: VIEW_H, left: 0, top: 0, width: VIEW_W, height: VIEW_H, cssScale: 1 };
const listeners = new Set<(d: DisplayInfo) => void>();

export function display(): DisplayInfo { return current; }
export function onDisplayChange(fn: (d: DisplayInfo) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function computeDisplay(): DisplayInfo {
  const dpr = Math.max(1, Math.min(4, window.devicePixelRatio || 1));
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  // Largest 16:9 rect that fits the window (CSS px): letterboxed, never stretched.
  const f = Math.min(vw / VIEW_W, vh / VIEW_H);
  // Backbuffer: full device resolution of that rect, in whole device px.
  const fitW = Math.min(Math.floor(VIEW_W * f * dpr), Math.floor((vh * dpr * VIEW_W) / VIEW_H));
  const bufferW = Math.max(VIEW_W / 2, Math.min(MAX_BUFFER_W, fitW));
  const zoom = bufferW / VIEW_W;
  const bufferH = Math.round(VIEW_H * zoom);
  // CSS size = backbuffer / dpr, so each canvas pixel lands on exactly one screen pixel
  // (no browser resampling blur). Only above MAX_BUFFER_W (5K+) does CSS scale it up.
  const up = fitW > MAX_BUFFER_W ? fitW / MAX_BUFFER_W : 1;
  const width = (bufferW * up) / dpr, height = (bufferH * up) / dpr;
  // Snap the offset to whole device pixels so the canvas maps 1:1 onto the screen.
  const left = Math.round(((vw - width) / 2) * dpr) / dpr;
  const top = Math.round(((vh - height) / 2) * dpr) / dpr;
  return { zoom, bufferW, bufferH, left, top, width, height, cssScale: width / VIEW_W };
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

/** Rounds a world coordinate to the backbuffer pixel grid (1/zoom world units): no sub-pixel shimmer. */
export function snap(v: number): number {
  const z = current.zoom;
  return Math.round(v * z) / z;
}

/**
 * Texture resolution for in-world Phaser text: at least one texel per backbuffer pixel at the
 * current (possibly fractional) zoom, with headroom for camera zoom punches, so glyph edges stay
 * crisp instead of being bilinearly upscaled.
 */
export function textResolution(z = current.zoom): number {
  return Math.min(8, Math.max(1, Math.ceil(z * 1.25)));
}
