// ---------------------------------------------------------------------------
// Clockwork biome: the Foundry. Brass, copper and verdigris under tall lit
// windows; giant gear trains in the haze, boilers and gauges up close.
// ---------------------------------------------------------------------------
import type { Theme } from '../theme';
import { X2D, RGB, Rng, LCtx, PCtx, TAU, WHITE, rgba, mix, adjust, hx, lin, glow, stamp, seedOf, mist, path, roundArch, gear, gearPath, tube, tubeV, light, over, rng } from './brush';

const COPPER = hx('#b8683a'), VERD = hx('#4f9484'), HOT = hx('#ffb648');

export function skyFurnace(x: X2D, w: number, h: number, _t: Theme, seed: number): void {
  const R = rng(seed + 9);
  glow(x, w * 0.5, h * 0.78, w * 0.7, hx('#ffc060'), 0.55, h * 0.5);
  for (let i = 0; i < 14; i++) glow(x, R() * w, R() * h * 0.7, 50 + R() * 90, hx(R() < 0.5 ? '#ffe2a8' : '#6a3a28'), 0.14, 24 + R() * 24);
}

function pipeV(x: X2D, px: number, y0: number, y1: number, r: number, col: RGB, lt: RGB, step = 52): void {
  x.fillStyle = tube(x, px - r, px + r, col, lt); x.fillRect(px - r, y0, r * 2, y1 - y0);
  for (let y = y0 + step * 0.4; y < y1 - 4; y += step) { x.fillStyle = rgba(adjust(col, -0.14)); x.fillRect(px - r - 1.8, y + 0.9, r * 2 + 3.6, 5); x.fillStyle = tube(x, px - r - 1.8, px + r + 1.8, mix(col, lt, 0.12), lt, 0.6); x.fillRect(px - r - 1.8, y, r * 2 + 3.6, 4.6); }
}
/** Pipe that runs down, turns and runs sideways, one stroke per tone for a round section. */
function pipeBend(x: X2D, pts: [number, number][], r: number, col: RGB, lt: RGB): void {
  x.lineJoin = 'round'; x.lineCap = 'butt';
  const run = (w: number, c: string, o: number) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => { if (!i) x.moveTo(a + o, b + o); else if (i < pts.length - 1) x.arcTo(a + o, b + o, pts[i + 1][0] + o, pts[i + 1][1] + o, r * 2.4); else x.lineTo(a + o, b + o); }); x.stroke(); };
  run(r * 2 + 1.2, rgba(adjust(col, -0.16)), 0); run(r * 1.8, rgba(col), 0); run(r * 0.9, rgba(mix(col, lt, 0.3)), -r * 0.28); run(r * 0.3, rgba(mix(col, lt, 0.75)), -r * 0.42);
}
export function gauge(x: X2D, cx: number, cy: number, r: number, k: number, rim: RGB, face = hx('#f4e8c8'), a = 1): void {
  x.save(); x.globalAlpha *= a;
  x.fillStyle = rgba(adjust(rim, -0.18)); x.beginPath(); x.arc(cx, cy, r * 1.14, 0, TAU); x.fill();
  x.fillStyle = lin(x, cx - r, cy - r, cx + r, cy + r, [0, mix(rim, WHITE, 0.5)], [0.5, rim], [1, adjust(rim, -0.12)]); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
  x.fillStyle = lin(x, 0, cy - r, 0, cy + r, [0, adjust(face, -0.12)], [1, face]); x.beginPath(); x.arc(cx, cy, r * 0.78, 0, TAU); x.fill();
  x.strokeStyle = '#c84030'; x.lineWidth = r * 0.14; x.beginPath(); x.arc(cx, cy, r * 0.62, -0.5, 0.65); x.stroke();
  x.strokeStyle = '#3a2820'; x.lineWidth = r * 0.07; x.beginPath(); for (let i = 0; i <= 8; i++) { const t = Math.PI * 0.8 + (i / 8) * Math.PI * 1.4; x.moveTo(cx + Math.cos(t) * r * 0.54, cy + Math.sin(t) * r * 0.54); x.lineTo(cx + Math.cos(t) * r * 0.7, cy + Math.sin(t) * r * 0.7); } x.stroke();
  const t = Math.PI * (0.8 + 1.4 * k); x.lineCap = 'round'; x.lineWidth = r * 0.12; x.beginPath(); x.moveTo(cx - Math.cos(t) * r * 0.16, cy - Math.sin(t) * r * 0.16); x.lineTo(cx + Math.cos(t) * r * 0.58, cy + Math.sin(t) * r * 0.58); x.stroke();
  x.fillStyle = 'rgba(255,255,255,0.4)'; x.beginPath(); x.ellipse(cx - r * 0.25, cy - r * 0.38, r * 0.34, r * 0.17, -0.6, 0, TAU); x.fill();
  x.restore();
}
function steam(c: LCtx, px: number, y: number, h: number, a: number): void {
  stamp(c, px, 60, seedOf(c.R), (x, R) => { for (let i = 0; i < 9; i++) { const k = i / 9; glow(x, Math.sin(k * 3 + R() * 0.6) * 12 * k + (R() - 0.3) * 14 * k, y - k * h, 7 + k * 26, hx('#fff0d8'), a * (1 - k * 0.75), 6 + k * 17); } });
}

// ------------------------------------------------------------------ layers
/** Far wall of the hall: riveted panels and tall round-headed windows burning gold. */
function hall(c: LCtx, _seed: number): void {
  const { x, W, H, col, light: lt, acc } = c, bays = 4, bw = W / bays;
  x.fillStyle = lin(x, 0, 0, 0, 340, [0, adjust(col, -0.1)], [0.5, col], [1, mix(col, acc, 0.25)]); x.fillRect(0, 0, W, H);
  for (let i = 0; i < 24; i++) for (let j = 0; j < 12; j++) { const px = (i * W) / 24, py = j * 32 + (i % 2) * 16; x.fillStyle = rgba((i * 7 + j * 5) % 3 ? adjust(col, -0.02) : mix(col, lt, 0.06), 0.55); x.fillRect(px + 0.5, py + 0.5, W / 24 - 1, 31); x.fillStyle = rgba(mix(col, lt, 0.35), 0.5); for (const [a, b] of [[3, 3], [W / 24 - 3, 3]]) { x.beginPath(); x.arc(px + a, py + b, 0.8, 0, TAU); x.fill(); } }
  for (let b = 0; b < bays; b++) {
    const cx = (b + 0.5) * bw, ww = 96, t = 62, h = 224, l = cx - ww / 2;
    glow(x, cx, t + h * 0.5, 130, acc, 0.5, 160);
    x.save(); x.beginPath(); roundArch(x, l, t, ww, h); x.fillStyle = lin(x, 0, t, 0, t + h, [0, hx('#ffd98a')], [0.4, hx('#fff2c4')], [1, hx('#ff9a44')]); x.fill(); x.clip();
    // chimneys and a drifting pall outside
    x.fillStyle = 'rgba(214,128,62,0.55)'; for (const [dx, w2, top] of [[-34, 11, 110], [-14, 8, 142], [16, 14, 96], [36, 9, 132]]) { x.fillRect(cx + dx - w2 / 2, t + top, w2, h); x.fillRect(cx + dx - w2 / 2 - 1.5, t + top, w2 + 3, 4); glow(x, cx + dx + 9, t + top - 12, 26, hx('#e8a060'), 0.55, 14); }
    x.strokeStyle = rgba(adjust(col, -0.06)); x.lineWidth = 2; x.beginPath(); for (let k = 1; k < 6; k++) { x.moveTo(l + (ww * k) / 6, t); x.lineTo(l + (ww * k) / 6, t + h); } for (let y = t + ww / 2; y < t + h; y += 24) { x.moveTo(l, y); x.lineTo(l + ww, y); } x.stroke();
    x.restore();
    x.strokeStyle = rgba(adjust(col, -0.1)); x.lineWidth = 8; x.beginPath(); roundArch(x, l - 1, t - 1, ww + 2, h + 2); x.stroke(); x.strokeStyle = rgba(mix(col, lt, 0.35)); x.lineWidth = 3; x.stroke();
  }
  // pilasters and roof trusses
  for (let b = 0; b <= bays; b++) { const px = b * bw; x.fillStyle = tube(x, px - 13, px + 13, adjust(col, -0.03), lt, 0.3); x.fillRect(px - 13, 0, 26, H); x.fillStyle = rgba(mix(col, lt, 0.35)); for (let y = 12; y < 340; y += 16) for (const s of [-9, 9]) { x.beginPath(); x.arc(px + s, y, 1.1, 0, TAU); x.fill(); } }
  x.strokeStyle = rgba(adjust(col, -0.12)); x.lineWidth = 4; x.beginPath(); x.moveTo(0, 44); x.lineTo(W, 44); x.moveTo(0, 14); x.lineTo(W, 14); for (let i = 0; i < 32; i++) { const a = (i * W) / 32; x.moveTo(a, i % 2 ? 14 : 44); x.lineTo(a + W / 32, i % 2 ? 44 : 14); } x.stroke();
}

/** The great gear train and overhead steam mains. */
function gears(c: LCtx, _seed: number): void {
  const { x, W, col, light: lt, acc } = c, steel = hx('#7a5a4a');
  const G = (f: number, y: number, r: number, t: number, rot: number, cc: RGB, sp = 5) => stamp(c, W * f, r + 6, 1, (_x) => gear(_x, 0, y, r, t, rot, cc, lt, sp));
  G(0.1, 246, 92, 26, 0.1, mix(col, steel, 0.4), 6); G(0.255, 158, 44, 13, 0.06, mix(col, VERD, 0.35)); G(0.375, 262, 62, 18, 0, mix(col, COPPER, 0.35), 6);
  G(0.61, 208, 108, 30, 0.04, mix(col, steel, 0.25), 7); G(0.785, 128, 36, 11, 0.12, mix(col, COPPER, 0.45), 4); G(0.835, 258, 66, 19, 0.02, mix(col, VERD, 0.3), 6);
  // a clock face over the largest wheel
  stamp(c, W * 0.61, 60, 1, (_x) => { glow(_x, 0, 208, 66, acc, 0.4); gauge(_x, 0, 208, 40, 0.62, mix(col, lt, 0.25), hx('#ffe6b0')); });
  // mains
  for (const [f, r, cc] of [[0.02, 7, COPPER], [0.48, 9, col], [0.51, 5, VERD], [0.93, 6, col]] as [number, number, RGB][]) stamp(c, W * f, r + 4, 1, (_x) => pipeV(_x, 0, -4, 520, r, mix(cc, col, 0.35), lt));
  for (const [y, r, cc] of [[74, 4, COPPER], [84, 2.4, col]] as [number, number, RGB][]) { const m = adjust(mix(cc, col, 0.6), -0.1); x.fillStyle = tubeV(x, y - r, y + r, m, lt, 0.2); x.fillRect(0, y - r, W, r * 2); for (let i = 0; i < 8; i++) { const px = (i * W) / 8 + 20; x.fillStyle = tubeV(x, y - r - 2, y + r + 2, mix(m, lt, 0.1), lt, 0.6); x.fillRect(px, y - r - 1.8, 5, r * 2 + 3.6); } }
  // aerial haze: the train sits well behind the decks
  x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = lin(x, 0, 0, 0, 350, [0, hx('#b87a48'), 0.3], [0.6, hx('#d09458'), 0.3], [1, hx('#e0a868'), 0.4]); x.fillRect(0, 0, W, 520); x.restore();
  mist(c, 300, 50, hx('#ffcf90'), 0.34, 10);
  for (const f of [0.19, 0.48, 0.71]) steam(c, W * f, 296, 150, 0.2);
}

/** Machine floor: boilers, furnaces, valves and tanks, kept dark so the action reads. */
function machines(c: LCtx, _seed: number): void {
  const { x, W, H, col, light: lt, acc } = c;
  const B = 334;
  const boiler = (f: number, w: number, h: number, cc: RGB) => stamp(c, W * f, w / 2 + 24, 1, (_x) => {
    const m = mix(cc, col, 0.7), l = -w / 2, t = B - h;
    pipeBend(_x, [[w * 0.18, t + 6], [w * 0.18, t - 26], [w * 0.5 + 18, t - 26], [w * 0.5 + 18, B + 6]], 4, mix(COPPER, col, 0.55), lt);
    _x.fillStyle = rgba(adjust(m, -0.14)); _x.beginPath(); _x.roundRect(l - 1.2, t - 1.2, w + 2.4, h + 10, w * 0.36); _x.fill();
    _x.fillStyle = tube(_x, l, -l, m, lt, 0.42); _x.beginPath(); _x.roundRect(l, t, w, h + 8, w * 0.36); _x.fill();
    for (const k of [0.3, 0.62, 0.9]) { _x.fillStyle = rgba(adjust(m, -0.12)); _x.fillRect(l - 1, t + h * k + 1, w + 2, 4); _x.fillStyle = tube(_x, l, -l, mix(m, lt, 0.12), lt, 0.6); _x.fillRect(l - 1, t + h * k, w + 2, 3.4); _x.fillStyle = rgba(mix(m, lt, 0.6), 0.8); for (let i = 0; i < 7; i++) { _x.beginPath(); _x.arc(l + 4 + (i * (w - 8)) / 6, t + h * k + 1.7, 0.85, 0, TAU); _x.fill(); } }
    gauge(_x, 0, t + h * 0.46, w * 0.13, 0.4, mix(col, lt, 0.4));
    const fy = t + h * 0.76; glow(_x, 0, fy, w * 0.55, HOT, 0.7); _x.fillStyle = rgba(adjust(col, -0.08)); _x.beginPath(); _x.arc(0, fy, w * 0.17, 0, TAU); _x.fill(); _x.fillStyle = lin(_x, 0, fy - 8, 0, fy + 8, [0, HOT], [1, hx('#fff0b0')]); _x.beginPath(); _x.arc(0, fy, w * 0.13, 0, TAU); _x.fill(); _x.strokeStyle = rgba(adjust(col, -0.08)); _x.lineWidth = 1.6; _x.beginPath(); for (const k of [-0.07, 0, 0.07]) { _x.moveTo(w * k, fy - w * 0.13); _x.lineTo(w * k, fy + w * 0.13); } _x.stroke();
  });
  boiler(0.12, 62, 92, COPPER); boiler(0.23, 40, 62, VERD); boiler(0.58, 72, 104, mix(COPPER, hx('#8a6a4a'), 0.5)); boiler(0.86, 50, 74, VERD);
  for (const [f, r, y, t] of [[0.36, 26, 316, 11], [0.415, 17, 296, 8], [0.72, 32, 318, 13], [0.95, 20, 322, 9]]) stamp(c, W * f, r + 4, 1, (_x) => gear(_x, 0, y, r, t, 0.1, mix(col, lt, 0.1), lt, 5));
  for (const [f, h] of [[0.31, 118], [0.485, 86], [0.665, 96], [0.79, 132]]) stamp(c, W * f, 14, 1, (_x) => { pipeV(_x, 0, B - h, B + 8, 4.6, mix(col, COPPER, 0.25), lt, 40); _x.fillStyle = tube(_x, -8, 8, mix(col, lt, 0.12), lt); path(_x, [-8, B - h - 5, 8, B - h - 5, 5.6, B - h + 3, -5.6, B - h + 3]); _x.fill(); });
  for (const [f, h] of [[0.31, 118], [0.79, 132]]) steam(c, W * f, B - h - 6, 100, 0.26);
  x.fillStyle = lin(x, 0, B - 2, 0, B + 40, [0, mix(col, lt, 0.16)], [0.08, col], [1, adjust(col, -0.05)]); x.fillRect(0, B - 1, W, H - B + 1);
  for (let i = 0; i < 48; i++) { x.fillStyle = rgba(mix(col, lt, 0.32), 0.8); x.beginPath(); x.arc((i + 0.5) * (W / 48), B + 4, 1, 0, TAU); x.fill(); }
  mist(c, 346, 24, acc, 0.14, 9);
}
export const CLOCKWORK_LAYERS = { cw_hall: hall, cw_gears: gears, cw_machines: machines };

// ------------------------------------------------------------------ props
const raw = { raw: true } as const;
export const CLOCKWORK_PROP_SIZE = { k_gears: [66, 58], k_boiler: [50, 76], k_furnace: [62, 64], k_pipes: [58, 66], k_gauge: [26, 48], k_lamp: [22, 58], k_automaton: [40, 46], k_cogs: [24, 14], k_valve: [18, 24], k_crate: [22, 20], k_vent: [20, 12], k_tools: [22, 14] } as const satisfies Record<string, readonly [number, number]>;
export type ClockworkProp = keyof typeof CLOCKWORK_PROP_SIZE;
export const CLOCKWORK_BIG: ClockworkProp[] = ['k_gears', 'k_boiler', 'k_furnace', 'k_pipes', 'k_gauge', 'k_lamp', 'k_automaton'];
const brass = (P: PCtx) => P.r.m('#c8923e', { spec: true, contrast: 1.15 }), copper = (P: PCtx) => P.r.m('#b8643c', { spec: true, contrast: 1.1 }), iron = (P: PCtx) => P.r.m('#5e4e50', { spec: true }), verd = (P: PCtx) => P.r.m('#4f9484', { spec: true });
const rivets = (P: PCtx, m: number, x0: number, x1: number, y: number, n: number) => { for (let i = 0; i < n; i++) P.r.px(x0 + ((x1 - x0) * i) / (n - 1) - 0.5, y - 0.5, m, 4, { raw: true, r: 0.6 }); };
/** Outlined gear in vector, matching the inked sprites. */
function inkGear(x: X2D, cx: number, cy: number, r: number, t: number, rot: number, c: RGB, sp: number): void { x.strokeStyle = '#2a1820'; x.lineWidth = 1.7; x.lineJoin = 'round'; x.beginPath(); gearPath(x, cx, cy, r, t, rot); x.stroke(); gear(x, cx, cy, r, t, rot, c, hx('#fff0c0'), sp); }

export const CLOCKWORK_PROPS: Record<ClockworkProp, (P: PCtx) => void> = {
  k_gears(P) {
    const { r, R, cx, by } = P, ir = iron(P), rot = R();
    r.rect(cx - 27, by - 5, 54, 5, ir, raw); r.poly([cx - 14, by - 5, cx - 10, by - 31, cx - 4, by - 31, cx, by - 5], ir, raw); r.poly([cx + 11, by - 5, cx + 14, by - 20, cx + 19, by - 20, cx + 22, by - 5], ir, raw); rivets(P, ir, cx - 24, cx + 24, by - 2.6, 9);
    over(P, (x) => { inkGear(x, cx + 5.6, by - 46, 9.6, 9, 0.3, hx('#4f9484'), 4); inkGear(x, cx + 16.6, by - 20, 13.4, 11, rot, hx('#b8643c'), 5); inkGear(x, cx - 8, by - 31, 20, 15, 0.2, hx('#c8923e'), 6); });
  },
  k_boiler(P) {
    const { r, cx, by } = P, co = copper(P), b = brass(P), ir = iron(P), dk = r.m('#2a1a1e');
    for (const s of [-1, 1]) r.poly([cx + s * 12, by - 10, cx + s * 17, by, cx + s * 21, by, cx + s * 17, by - 12], ir, raw);
    r.capsule(cx + 9, by - 56, cx + 9, by - 70, 3, 3, b, raw); r.capsule(cx + 9, by - 70, cx + 20, by - 70, 3, 3, b, raw); r.capsule(cx + 20.6, by - 70, cx + 20.6, by - 12, 2.8, 2.8, b, raw);
    r.ellipse(cx - 1, by - 52, 17, 11, co, raw); r.rect(cx - 18, by - 52, 34, 42, co, raw); r.ellipse(cx - 1, by - 11, 17, 5, co, raw);
    for (const y of [52, 34, 14]) { r.rect(cx - 19, by - y - 1.6, 36, 3.6, b, raw); rivets(P, b, cx - 16, cx + 14, by - y + 0.2, 7); }
    r.ellipse(cx - 1, by - 23, 7, 7, ir, raw); r.ellipse(cx - 1, by - 23, 5, 5, dk, raw); r.capsule(cx - 11, by - 62, cx - 11, by - 66, 2.4, 2.4, b, raw); r.ellipse(cx - 11, by - 68, 4.4, 1.6, b, raw);
    over(P, (x) => { glow(x, cx - 1, by - 23, 13, HOT, 0.75); x.fillStyle = lin(x, 0, by - 28, 0, by - 18, [0, hx('#ff8a28')], [1, hx('#fff0a8')]); x.beginPath(); x.arc(cx - 1, by - 23, 4.2, 0, TAU); x.fill(); x.strokeStyle = '#2a1a1e'; x.lineWidth = 1; x.beginPath(); for (const k of [-2, 0.2, 2.4]) { x.moveTo(cx - 1 + k, by - 27.4); x.lineTo(cx - 1 + k, by - 18.6); } x.stroke(); gauge(x, cx - 1, by - 43, 5.4, 0.55, hx('#d8a850')); });
    light(P, cx - 1, by - 23, 34, '#ffa040', 0.22);
  },
  k_furnace(P) {
    const { r, cx, by } = P, br = r.m('#7a4a40', { dither: true }), ir = iron(P), b = brass(P), dk = r.m('#241418');
    r.rect(cx + 8, by - 60, 12, 26, br, raw); r.rect(cx + 6, by - 63, 16, 4, ir, raw);
    r.poly([cx - 28, by, cx - 26, by - 32, cx - 18, by - 42, cx + 18, by - 42, cx + 26, by - 32, cx + 28, by], br, raw);
    for (let j = 0; j < 6; j++) { r.line(cx - 26, by - 6 - j * 6, cx + 25, by - 6 - j * 6, br, 1, { raw: true, w: 0.45 }); for (let i = 0; i < 6; i++) { const X = cx - 23 + i * 9 + (j % 2) * 4.5; if (Math.abs(X - cx) < 27) r.line(X, by - 6 - j * 6, X, by - 1 - j * 6, br, 1, { raw: true, w: 0.45 }); } }
    r.rect(cx - 29, by - 4, 58, 4, ir, raw); r.rect(cx - 28, by - 36, 56, 3.4, ir, raw); rivets(P, b, cx - 25, cx + 25, by - 34.3, 9);
    r.poly([cx - 15, by - 4, cx - 15, by - 18, cx - 10, by - 27, cx, by - 30, cx + 10, by - 27, cx + 15, by - 18, cx + 15, by - 4], ir, raw); r.poly([cx - 12, by - 5, cx - 12, by - 17, cx - 8, by - 24, cx, by - 27, cx + 8, by - 24, cx + 12, by - 17, cx + 12, by - 5], dk, raw);
    over(P, (x) => { x.save(); x.beginPath(); roundArch(x, cx - 11.4, by - 26, 22.8, 21); x.clip(); x.fillStyle = lin(x, 0, by - 27, 0, by - 5, [0, hx('#8a2a18')], [0.5, hx('#ff7a24')], [1, hx('#fff0a0')]); x.fillRect(cx - 13, by - 28, 26, 24); for (const [dx, h, cc] of [[-7, 13, '#ffb040'], [0, 18, '#ffd060'], [7, 12, '#ffb040'], [-3, 10, '#fff2b0'], [4, 9, '#fff2b0']] as [number, number, string][]) { x.fillStyle = cc; x.beginPath(); x.moveTo(cx + dx, by - 5 - h); x.bezierCurveTo(cx + dx + 5, by - 5 - h * 0.4, cx + dx + 4, by - 4, cx + dx, by - 4); x.bezierCurveTo(cx + dx - 4, by - 4, cx + dx - 5, by - 5 - h * 0.4, cx + dx, by - 5 - h); x.fill(); } x.restore(); glow(x, cx, by - 13, 27, HOT, 0.6); x.strokeStyle = '#2c2026'; x.lineWidth = 1.4; x.beginPath(); for (const k of [-6, 0, 6]) { x.moveTo(cx + k, by - 5); x.lineTo(cx + k, by - 26 + Math.abs(k) * 0.35); } x.stroke(); });
    light(P, cx, by - 14, 52, '#ff9030', 0.28);
  },
  k_pipes(P) {
    const { r, R, cx, by } = P, co = copper(P), b = brass(P), v = verd(P);
    const run = (pts: [number, number][], w: number, m: number) => { for (let i = 0; i < pts.length - 1; i++) r.capsule(cx + pts[i][0], by - pts[i][1], cx + pts[i + 1][0], by - pts[i + 1][1], w, w, m, { ...raw, g: 60 + m }); };
    run([[-20, 0], [-20, 48], [2, 48], [2, 62]], 3.6, co); run([[20, 0], [20, 34], [-6, 34], [-6, 16], [6, 16], [6, 0]], 3.2, b); run([[13, 0], [13, 56], [24, 56]], 2.3, v);
    for (const [X, y, w] of [[-20, 14, 5.4], [-20, 36, 5.4], [20, 12, 5], [20, 25, 5], [2, 57, 5.4], [13, 44, 3.8], [6, 6, 5]]) { r.rect(cx + X - w, by - y, w * 2, 3, b, raw); }
    void R; over(P, (x) => { x.strokeStyle = '#3a1418'; x.lineWidth = 2.6; x.beginPath(); x.arc(cx - 8, by - 48, 5.6, 0, TAU); x.stroke(); x.strokeStyle = '#d04a38'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx - 8, by - 48, 5.6, 0, TAU); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; x.moveTo(cx - 8 + Math.cos(a) * 5.4, by - 48 + Math.sin(a) * 5.4); x.lineTo(cx - 8 - Math.cos(a) * 5.4, by - 48 - Math.sin(a) * 5.4); } x.stroke(); gauge(x, cx + 7, by - 34, 5, 0.7, hx('#d8a850')); for (let i = 0; i < 6; i++) glow(x, cx + 25 + Math.sin(i) * 2, by - 57 - i * 0.9, 4 + i * 0.4, hx('#fff4e0'), 0.35); });
  },
  k_gauge(P) {
    const { r, R, cx, by } = P, b = brass(P), ir = iron(P), k = R();
    r.rect(cx - 8, by - 4, 16, 4, ir, raw); r.poly([cx - 5, by - 4, cx - 2.4, by - 9, cx + 2.4, by - 9, cx + 5, by - 4], b, raw); r.capsule(cx, by - 8, cx, by - 28, 2, 2, b, raw); r.ellipse(cx, by - 18, 3.4, 1.8, b, raw); r.ellipse(cx, by - 35.4, 10.4, 10.4, b, raw);
    over(P, (x) => gauge(x, cx, by - 35.4, 9.4, 0.25 + k * 0.6, hx('#d8a24a')));
  },
  k_lamp(P) {
    const { r, cx, by } = P, b = brass(P), ir = iron(P);
    r.rect(cx - 7, by - 4, 14, 4, ir, raw); r.capsule(cx, by - 4, cx, by - 38, 1.7, 1.4, ir, raw); for (const y of [9, 24]) r.ellipse(cx, by - y, 2.8, 1.7, b, raw); r.rect(cx - 4, by - 41, 8, 3.4, b, raw); r.poly([cx - 5, by - 52, cx + 5, by - 52, cx + 2, by - 56, cx - 2, by - 56], b, raw);
    over(P, (x) => { glow(x, cx, by - 46.6, 14, hx('#ffc860'), 0.8); x.fillStyle = 'rgba(255,226,150,0.55)'; x.strokeStyle = '#3a2420'; x.lineWidth = 0.7; x.beginPath(); x.ellipse(cx, by - 46.8, 5, 5.7, 0, 0, TAU); x.fill(); x.stroke(); x.strokeStyle = '#fffbe0'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(cx - 1.8, by - 41.6); for (let i = 0; i < 7; i++) x.lineTo(cx - 1.8 + i * 0.6, by - (i % 2 ? 50 : 44.6)); x.lineTo(cx + 1.8, by - 41.6); x.stroke(); });
    light(P, cx, by - 47, 42, '#ffc860', 0.06);
  },
  k_automaton(P) {
    // a retired worker, slumped and rusting
    const { r, cx, by } = P, b = r.m('#96744a', { spec: true, dither: true }), ir = iron(P), v = verd(P), dk = r.m('#231820');
    r.capsule(cx - 3, by - 6, cx - 16, by - 3.6, 3.2, 2.7, ir, raw); r.capsule(cx + 6, by - 6, cx + 11, by - 14, 3.2, 2.8, ir, raw); r.capsule(cx + 11, by - 14, cx + 15, by - 2.6, 2.8, 2.6, ir, raw); r.ellipse(cx - 17, by - 4.4, 2.8, 4.2, b, raw); r.ellipse(cx + 16, by - 2.2, 4.2, 2.3, b, raw);
    r.poly([cx - 9, by - 5, cx - 10, by - 23, cx - 4, by - 28, cx + 8, by - 27, cx + 11, by - 21, cx + 9, by - 5], b, raw); r.ellipse(cx, by - 14.6, 5, 5, dk, raw);
    r.capsule(cx - 10, by - 21, cx - 14, by - 11, 2.7, 2.3, ir, raw); r.capsule(cx - 14, by - 11, cx - 11, by - 3, 2.3, 2, ir, raw); r.capsule(cx + 10, by - 21, cx + 14, by - 12, 2.7, 2.3, ir, raw); r.ellipse(cx - 9.6, by - 22, 3.8, 3.4, v, raw); r.ellipse(cx + 10.4, by - 22, 3.8, 3.4, v, raw);
    r.poly([cx - 5, by - 27, cx - 7, by - 35, cx - 4, by - 40, cx + 5, by - 39, cx + 8, by - 33, cx + 6, by - 26], b, raw); r.ellipse(cx - 2.4, by - 32.6, 2.3, 2.3, dk, raw); r.ellipse(cx + 3.6, by - 32, 2.3, 2.3, dk, raw); r.capsule(cx + 1, by - 39, cx + 3, by - 43, 0.7, 0.7, ir, raw); r.ellipse(cx + 3.2, by - 43.6, 1.4, 1.4, copper(P), raw);
    over(P, (x) => { inkGear(x, cx, by - 14.6, 3.9, 8, 0.2, hx('#c8923e'), 4); glow(x, cx + 3.6, by - 32, 5, HOT, 0.8); x.fillStyle = '#ffe9a0'; x.beginPath(); x.arc(cx + 3.6, by - 32, 0.9, 0, TAU); x.fill(); });
  },
  k_cogs(P) { const { by, R } = P, a = R(); over(P, (x) => { inkGear(x, 16.6, by - 4.6, 4.6, 8, a, hx('#4f9484'), 4); inkGear(x, 6.4, by - 5.4, 5.4, 9, a * 2, hx('#c8923e'), 4); inkGear(x, 12, by - 2.8, 2.9, 7, 0.4, hx('#b8643c'), 3); }); },
  k_valve(P) { const { r, cx, by } = P, b = brass(P), ir = iron(P); r.rect(cx - 6, by - 3, 12, 3, ir, raw); r.capsule(cx, by - 3, cx, by - 14, 2.4, 2, b, raw); r.ellipse(cx, by - 8, 3.6, 2, b, raw); over(P, (x) => { for (const [w, c] of [[2.7, '#3a1418'], [1.5, '#d04a38']] as [number, string][]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.arc(cx, by - 16, 5.6, 0, TAU); for (let i = 0; i < 2; i++) { const a = 0.6 + (i * Math.PI) / 2; x.moveTo(cx + Math.cos(a) * 5.4, by - 16 + Math.sin(a) * 5.4); x.lineTo(cx - Math.cos(a) * 5.4, by - 16 - Math.sin(a) * 5.4); } x.stroke(); } x.fillStyle = '#ffe2a0'; x.beginPath(); x.arc(cx, by - 16, 1.4, 0, TAU); x.fill(); }); },
  k_crate(P) { const { r, cx, by } = P, w = r.m('#8a5a38'), b = brass(P); r.rect(cx - 8.5, by - 16, 17, 16, w, raw); for (const y of [12, 8, 4]) r.line(cx - 8, by - y, cx + 7, by - y, w, 1, { raw: true, w: 0.5 }); for (const X of [-8.5, 5.5]) r.rect(cx + X, by - 16.5, 3, 17, b, raw); r.rect(cx - 9, by - 17.4, 18, 2.4, b, raw); over(P, (x) => { x.strokeStyle = 'rgba(48,28,24,0.75)'; x.lineWidth = 1; x.beginPath(); gearPath(x, cx, by - 7.6, 3.8, 8); x.moveTo(cx + 1.4, by - 7.6); x.arc(cx, by - 7.6, 1.4, 0, TAU); x.stroke(); }); },
  k_vent(P) { const { r, cx, by } = P, ir = iron(P), b = brass(P); r.poly([cx - 8.5, by, cx - 7, by - 5, cx + 7, by - 5, cx + 8.5, by], ir, raw); r.rect(cx - 7.5, by - 6.4, 15, 1.8, b, raw); for (const k of [-4, 0, 4]) r.line(cx + k, by - 4, cx + k, by - 1.4, ir, 0, { raw: true, w: 0.9 }); over(P, (x) => { for (let i = 0; i < 4; i++) glow(x, cx + Math.sin(i * 2) * 3, by - 7 - i, 5, hx('#fff2dc'), 0.32); }); },
  k_tools(P) { const { r, by } = P, red = r.m('#a8483a'), ir = r.m('#9a94a0', { spec: true }), w = r.m('#8a5a38'); r.rect(3, by - 7, 15, 7, red, raw); r.rect(2.4, by - 8.4, 16.2, 2, red, { ...raw, bias: 0.1 }); r.capsule(6, by - 9, 6.4, by - 12, 0.7, 0.7, ir, raw); r.capsule(6.4, by - 12.4, 14, by - 12.4, 0.8, 0.8, ir, raw); r.capsule(14, by - 9, 14, by - 12, 0.7, 0.7, ir, raw); r.px(10, by - 6, ir, 4, { raw: true, r: 0.9 }); r.capsule(16, by - 0.8, 21, by - 5, 0.8, 0.8, w, raw); },
};
export type { Rng };
